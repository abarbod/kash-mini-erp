import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { PostingService } from '../posting/posting.service';

@Injectable()
export class InvoicesService {
  constructor(
    @Inject('DATABASE_POOL') private pool: Pool,
    private postingService: PostingService,
  ) {}

  async generateInvoiceNumber(companyId: string): Promise<string> {
    const result = await this.pool.query(
      `SELECT invoice_no FROM public.invoices 
       WHERE company_id = $1 
       ORDER BY created_at DESC 
       LIMIT 1`,
      [companyId],
    );

    let nextNum = 1;
    if (result.rows.length > 0) {
      const lastInvoiceNo = result.rows[0].invoice_no;
      const match = lastInvoiceNo.match(/INV-(\d+)/);
      if (match) {
        nextNum = parseInt(match[1], 10) + 1;
      }
    }

    return `INV-${nextNum.toString().padStart(6, '0')}`;
  }

  async calculateTotals(companyId: string, lines: any[]) {
    let subtotal = 0;
    let vatTotal = 0;

    for (const line of lines) {
      const lineSubtotal = parseFloat(line.qty) * parseFloat(line.unit_price);
      subtotal += lineSubtotal;

      // Get VAT rate if provided
      if (line.vat_rate_id) {
        const vatResult = await this.pool.query(
          'SELECT rate FROM public.vat_rates WHERE id = $1 AND company_id = $2',
          [line.vat_rate_id, companyId],
        );

        if (vatResult.rows.length > 0) {
          const vatRate = parseFloat(vatResult.rows[0].rate);
          const lineVat = lineSubtotal * vatRate;
          vatTotal += lineVat;
        }
      }
    }

    const total = subtotal + vatTotal;

    return {
      subtotal: Math.round(subtotal * 100) / 100,
      vat_total: Math.round(vatTotal * 100) / 100,
      total: Math.round(total * 100) / 100,
    };
  }

  async create(companyId: string, createInvoiceDto: CreateInvoiceDto, userId: string) {
    const { customer_id, invoice_date, lines, notes } = createInvoiceDto;

    // Validate customer exists
    const customerResult = await this.pool.query(
      'SELECT id FROM public.customers WHERE id = $1 AND company_id = $2',
      [customer_id, companyId],
    );

    if (customerResult.rows.length === 0) {
      throw new NotFoundException('Customer not found');
    }

    if (!lines || lines.length === 0) {
      throw new BadRequestException('Invoice must have at least one line');
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // Calculate totals
      const totals = await this.calculateTotals(companyId, lines);

      // Generate invoice number
      const invoiceNo = await this.generateInvoiceNumber(companyId);

      // Create invoice
      const invoiceResult = await client.query(
        `INSERT INTO public.invoices (
          company_id, invoice_no, customer_id, invoice_date, status, payment_status,
          subtotal, vat_total, total, notes, created_by, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, 'draft', 'unpaid', $5, $6, $7, $8, $9, NOW(), NOW())
        RETURNING *`,
        [
          companyId,
          invoiceNo,
          customer_id,
          invoice_date,
          totals.subtotal,
          totals.vat_total,
          totals.total,
          notes || null,
          userId,
        ],
      );

      const invoiceId = invoiceResult.rows[0].id;

      // Create invoice lines
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const lineSubtotal = Number(line.qty) * Number(line.unit_price);

        // Calculate VAT for this line
        let lineVat = 0;
        if (line.vat_rate_id) {
          const vatResult = await client.query(
            'SELECT rate FROM public.vat_rates WHERE id = $1 AND company_id = $2',
            [line.vat_rate_id, companyId],
          );

          if (vatResult.rows.length > 0) {
            const vatRate = parseFloat(vatResult.rows[0].rate);
            lineVat = lineSubtotal * vatRate;
          }
        }

        const lineTotal = lineSubtotal + lineVat;

        await client.query(
          `INSERT INTO public.invoice_lines (
            company_id, invoice_id, item_id, description, qty, unit_price,
            vat_rate_id, line_subtotal, line_vat, line_total, created_at, updated_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())`,
          [
            companyId,
            invoiceId,
            line.item_id || null,
            line.description,
            line.qty,
            line.unit_price,
            line.vat_rate_id || null,
            Math.round(lineSubtotal * 100) / 100,
            Math.round(lineVat * 100) / 100,
            Math.round(lineTotal * 100) / 100,
          ],
        );
      }

      await client.query('COMMIT');

      return this.findOne(companyId, invoiceId);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async findAll(companyId: string, filters?: { status?: string; customer_id?: string; start_date?: string; end_date?: string }) {
    let query = 'SELECT i.*, c.name as customer_name FROM public.invoices i JOIN public.customers c ON i.customer_id = c.id WHERE i.company_id = $1';
    const params: any[] = [companyId];
    let paramCount = 2;

    if (filters?.status) {
      query += ` AND i.status = $${paramCount++}`;
      params.push(filters.status);
    }

    if (filters?.customer_id) {
      query += ` AND i.customer_id = $${paramCount++}`;
      params.push(filters.customer_id);
    }

    if (filters?.start_date) {
      query += ` AND i.invoice_date >= $${paramCount++}`;
      params.push(filters.start_date);
    }

    if (filters?.end_date) {
      query += ` AND i.invoice_date <= $${paramCount++}`;
      params.push(filters.end_date);
    }

    query += ' ORDER BY i.invoice_date DESC, i.created_at DESC';

    const result = await this.pool.query(query, params);
    return result.rows;
  }

  async findOne(companyId: string, id: string) {
    const invoiceResult = await this.pool.query(
      `SELECT i.*, c.name as customer_name, c.email as customer_email
       FROM public.invoices i
       JOIN public.customers c ON i.customer_id = c.id
       WHERE i.id = $1 AND i.company_id = $2`,
      [id, companyId],
    );

    if (invoiceResult.rows.length === 0) {
      throw new NotFoundException('Invoice not found');
    }

    const invoice = invoiceResult.rows[0];

    const linesResult = await this.pool.query(
      `SELECT il.*, i.name as item_name, i.sku, i.barcode
       FROM public.invoice_lines il
       LEFT JOIN public.items i ON il.item_id = i.id
       WHERE il.invoice_id = $1 AND il.company_id = $2
       ORDER BY il.created_at`,
      [id, companyId],
    );

    return {
      ...invoice,
      lines: linesResult.rows,
    };
  }

  async update(companyId: string, id: string, updateInvoiceDto: UpdateInvoiceDto, userId: string) {
    const invoice = await this.findOne(companyId, id);

    if (invoice.status === 'posted') {
      throw new BadRequestException('Cannot update posted invoice');
    }

    const { customer_id, invoice_date, lines, notes } = updateInvoiceDto;

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // Update invoice header if needed
      if (customer_id || invoice_date || notes !== undefined) {
        const updates: string[] = [];
        const values: any[] = [];
        let paramCount = 1;

        if (customer_id) {
          updates.push(`customer_id = $${paramCount++}`);
          values.push(customer_id);
        }
        if (invoice_date) {
          updates.push(`invoice_date = $${paramCount++}`);
          values.push(invoice_date);
        }
        if (notes !== undefined) {
          updates.push(`notes = $${paramCount++}`);
          values.push(notes);
        }

        updates.push(`updated_at = NOW()`);
        values.push(id, companyId);

        await client.query(
          `UPDATE public.invoices 
           SET ${updates.join(', ')}
           WHERE id = $${paramCount++} AND company_id = $${paramCount++}`,
          values,
        );
      }

      // Update lines if provided
      if (lines) {
        // Delete existing lines
        await client.query(
          'DELETE FROM public.invoice_lines WHERE invoice_id = $1 AND company_id = $2',
          [id, companyId],
        );

        // Insert new lines
        const currentLines = lines.length > 0 ? lines : [];
        const totals = await this.calculateTotals(companyId, currentLines);

        for (const line of currentLines) {
          const lineSubtotal = Number(line.qty) * Number(line.unit_price);
          let lineVat = 0;

          if (line.vat_rate_id) {
            const vatResult = await client.query(
              'SELECT rate FROM public.vat_rates WHERE id = $1 AND company_id = $2',
              [line.vat_rate_id, companyId],
            );

            if (vatResult.rows.length > 0) {
              const vatRate = parseFloat(vatResult.rows[0].rate);
              lineVat = lineSubtotal * vatRate;
            }
          }

          const lineTotal = lineSubtotal + lineVat;

          await client.query(
            `INSERT INTO public.invoice_lines (
              company_id, invoice_id, item_id, description, qty, unit_price,
              vat_rate_id, line_subtotal, line_vat, line_total, created_at, updated_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())`,
            [
              companyId,
              id,
              line.item_id || null,
              line.description,
              line.qty,
              line.unit_price,
              line.vat_rate_id || null,
              Math.round(lineSubtotal * 100) / 100,
              Math.round(lineVat * 100) / 100,
              Math.round(lineTotal * 100) / 100,
            ],
          );
        }

        // Update totals
        await client.query(
          `UPDATE public.invoices 
           SET subtotal = $1, vat_total = $2, total = $3, updated_at = NOW()
           WHERE id = $4 AND company_id = $5`,
          [totals.subtotal, totals.vat_total, totals.total, id, companyId],
        );
      }

      await client.query('COMMIT');

      return this.findOne(companyId, id);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async remove(companyId: string, id: string) {
    const invoice = await this.findOne(companyId, id);

    if (invoice.status === 'posted') {
      throw new BadRequestException('Cannot delete posted invoice');
    }

    await this.pool.query('DELETE FROM public.invoices WHERE id = $1 AND company_id = $2', [
      id,
      companyId,
    ]);
  }

  async post(companyId: string, id: string, userId: string) {
    return this.postingService.postInvoice(companyId, id, userId);
  }
}

