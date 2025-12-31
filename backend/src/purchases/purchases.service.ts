import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { CreatePurchaseDto } from './dto/create-purchase.dto';
import { UpdatePurchaseDto } from './dto/update-purchase.dto';
import { PostingService } from '../posting/posting.service';

@Injectable()
export class PurchasesService {
  constructor(
    @Inject('DATABASE_POOL') private pool: Pool,
    private postingService: PostingService,
  ) {}

  async generatePurchaseNumber(companyId: string): Promise<string> {
    const result = await this.pool.query(
      `SELECT purchase_no FROM public.purchases 
       WHERE company_id = $1 
       ORDER BY created_at DESC 
       LIMIT 1`,
      [companyId],
    );

    let nextNum = 1;
    if (result.rows.length > 0) {
      const lastPurchaseNo = result.rows[0].purchase_no;
      const match = lastPurchaseNo.match(/PUR-(\d+)/);
      if (match) {
        nextNum = parseInt(match[1], 10) + 1;
      }
    }

    return `PUR-${nextNum.toString().padStart(6, '0')}`;
  }

  async calculateTotals(companyId: string, lines: any[]) {
    let subtotal = 0;
    let vatTotal = 0;

    for (const line of lines) {
      const lineSubtotal = parseFloat(line.qty) * parseFloat(line.unit_cost);
      subtotal += lineSubtotal;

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

  async create(companyId: string, createPurchaseDto: CreatePurchaseDto, userId: string) {
    const { supplier_id, purchase_date, lines, notes } = createPurchaseDto;

    const supplierResult = await this.pool.query(
      'SELECT id FROM public.suppliers WHERE id = $1 AND company_id = $2',
      [supplier_id, companyId],
    );

    if (supplierResult.rows.length === 0) {
      throw new NotFoundException('Supplier not found');
    }

    if (!lines || lines.length === 0) {
      throw new BadRequestException('Purchase must have at least one line');
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const totals = await this.calculateTotals(companyId, lines);
      const purchaseNo = await this.generatePurchaseNumber(companyId);

      const purchaseResult = await client.query(
        `INSERT INTO public.purchases (
          company_id, purchase_no, supplier_id, purchase_date, status, payment_status,
          subtotal, vat_total, total, notes, created_by, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, 'draft', 'unpaid', $5, $6, $7, $8, $9, NOW(), NOW())
        RETURNING *`,
        [
          companyId,
          purchaseNo,
          supplier_id,
          purchase_date,
          totals.subtotal,
          totals.vat_total,
          totals.total,
          notes || null,
          userId,
        ],
      );

      const purchaseId = purchaseResult.rows[0].id;

      for (const line of lines) {
        const lineSubtotal = Number(line.qty) * Number(line.unit_cost);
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
          `INSERT INTO public.purchase_lines (
            company_id, purchase_id, item_id, description, qty, unit_cost,
            vat_rate_id, line_subtotal, line_vat, line_total, created_at, updated_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())`,
          [
            companyId,
            purchaseId,
            line.item_id || null,
            line.description,
            line.qty,
            line.unit_cost,
            line.vat_rate_id || null,
            Math.round(lineSubtotal * 100) / 100,
            Math.round(lineVat * 100) / 100,
            Math.round(lineTotal * 100) / 100,
          ],
        );
      }

      await client.query('COMMIT');
      return this.findOne(companyId, purchaseId);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async findAll(companyId: string, filters?: { status?: string; supplier_id?: string; start_date?: string; end_date?: string }) {
    let query = 'SELECT p.*, s.name as supplier_name FROM public.purchases p JOIN public.suppliers s ON p.supplier_id = s.id WHERE p.company_id = $1';
    const params: any[] = [companyId];
    let paramCount = 2;

    if (filters?.status) {
      query += ` AND p.status = $${paramCount++}`;
      params.push(filters.status);
    }
    if (filters?.supplier_id) {
      query += ` AND p.supplier_id = $${paramCount++}`;
      params.push(filters.supplier_id);
    }
    if (filters?.start_date) {
      query += ` AND p.purchase_date >= $${paramCount++}`;
      params.push(filters.start_date);
    }
    if (filters?.end_date) {
      query += ` AND p.purchase_date <= $${paramCount++}`;
      params.push(filters.end_date);
    }

    query += ' ORDER BY p.purchase_date DESC, p.created_at DESC';
    const result = await this.pool.query(query, params);
    return result.rows;
  }

  async findOne(companyId: string, id: string) {
    const purchaseResult = await this.pool.query(
      `SELECT p.*, s.name as supplier_name, s.email as supplier_email
       FROM public.purchases p
       JOIN public.suppliers s ON p.supplier_id = s.id
       WHERE p.id = $1 AND p.company_id = $2`,
      [id, companyId],
    );

    if (purchaseResult.rows.length === 0) {
      throw new NotFoundException('Purchase not found');
    }

    const purchase = purchaseResult.rows[0];
    const linesResult = await this.pool.query(
      `SELECT pl.*, i.name as item_name, i.sku, i.barcode
       FROM public.purchase_lines pl
       LEFT JOIN public.items i ON pl.item_id = i.id
       WHERE pl.purchase_id = $1 AND pl.company_id = $2
       ORDER BY pl.created_at`,
      [id, companyId],
    );

    return { ...purchase, lines: linesResult.rows };
  }

  async update(companyId: string, id: string, updatePurchaseDto: UpdatePurchaseDto, userId: string) {
    const purchase = await this.findOne(companyId, id);
    if (purchase.status === 'posted') {
      throw new BadRequestException('Cannot update posted purchase');
    }

    const { supplier_id, purchase_date, lines, notes } = updatePurchaseDto;
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      if (supplier_id || purchase_date || notes !== undefined) {
        const updates: string[] = [];
        const values: any[] = [];
        let paramCount = 1;

        if (supplier_id) {
          updates.push(`supplier_id = $${paramCount++}`);
          values.push(supplier_id);
        }
        if (purchase_date) {
          updates.push(`purchase_date = $${paramCount++}`);
          values.push(purchase_date);
        }
        if (notes !== undefined) {
          updates.push(`notes = $${paramCount++}`);
          values.push(notes);
        }
        updates.push(`updated_at = NOW()`);
        values.push(id, companyId);

        await client.query(
          `UPDATE public.purchases SET ${updates.join(', ')} WHERE id = $${paramCount++} AND company_id = $${paramCount++}`,
          values,
        );
      }

      if (lines) {
        await client.query('DELETE FROM public.purchase_lines WHERE purchase_id = $1 AND company_id = $2', [id, companyId]);

        const totals = await this.calculateTotals(companyId, lines);
        for (const line of lines) {
          const lineSubtotal = Number(line.qty) * Number(line.unit_cost);
          let lineVat = 0;

          if (line.vat_rate_id) {
            const vatResult = await client.query('SELECT rate FROM public.vat_rates WHERE id = $1 AND company_id = $2', [line.vat_rate_id, companyId]);
            if (vatResult.rows.length > 0) {
              lineVat = lineSubtotal * parseFloat(vatResult.rows[0].rate);
            }
          }

          await client.query(
            `INSERT INTO public.purchase_lines (company_id, purchase_id, item_id, description, qty, unit_cost, vat_rate_id, line_subtotal, line_vat, line_total, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())`,
            [companyId, id, line.item_id || null, line.description, line.qty, line.unit_cost, line.vat_rate_id || null, Math.round(lineSubtotal * 100) / 100, Math.round(lineVat * 100) / 100, Math.round((lineSubtotal + lineVat) * 100) / 100],
          );
        }

        await client.query('UPDATE public.purchases SET subtotal = $1, vat_total = $2, total = $3, updated_at = NOW() WHERE id = $4 AND company_id = $5', [totals.subtotal, totals.vat_total, totals.total, id, companyId]);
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
    const purchase = await this.findOne(companyId, id);
    if (purchase.status === 'posted') {
      throw new BadRequestException('Cannot delete posted purchase');
    }
    await this.pool.query('DELETE FROM public.purchases WHERE id = $1 AND company_id = $2', [id, companyId]);
  }

  async post(companyId: string, id: string, userId: string) {
    return this.postingService.postPurchase(companyId, id, userId);
  }
}

