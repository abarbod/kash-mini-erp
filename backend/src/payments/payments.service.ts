import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { PostingService } from '../posting/posting.service';

@Injectable()
export class PaymentsService {
  constructor(
    @Inject('DATABASE_POOL') private pool: Pool,
    private postingService: PostingService,
  ) {}

  async generatePaymentNumber(companyId: string): Promise<string> {
    const result = await this.pool.query(
      `SELECT payment_no FROM public.payments WHERE company_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [companyId],
    );

    let nextNum = 1;
    if (result.rows.length > 0) {
      const lastPaymentNo = result.rows[0].payment_no;
      const match = lastPaymentNo.match(/PAY-(\d+)/);
      if (match) {
        nextNum = parseInt(match[1], 10) + 1;
      }
    }

    return `PAY-${nextNum.toString().padStart(6, '0')}`;
  }

  async create(companyId: string, createPaymentDto: CreatePaymentDto, userId: string) {
    const { payment_date, direction, party_type, party_id, amount, method, reference, notes, invoice_id, purchase_id } = createPaymentDto;

    // Validate party exists
    if (party_type === 'customer') {
      const customer = await this.pool.query('SELECT id FROM public.customers WHERE id = $1 AND company_id = $2', [party_id, companyId]);
      if (customer.rows.length === 0) throw new NotFoundException('Customer not found');
    } else {
      const supplier = await this.pool.query('SELECT id FROM public.suppliers WHERE id = $1 AND company_id = $2', [party_id, companyId]);
      if (supplier.rows.length === 0) throw new NotFoundException('Supplier not found');
    }

    const paymentNo = await this.generatePaymentNumber(companyId);

    const result = await this.pool.query(
      `INSERT INTO public.payments (
        company_id, payment_no, payment_date, direction, party_type, party_id, amount,
        method, reference, notes, invoice_id, purchase_id, status, created_by, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'posted', $13, NOW(), NOW())
      RETURNING *`,
      [companyId, paymentNo, payment_date, direction, party_type, party_id, amount, method, reference || null, notes || null, invoice_id || null, purchase_id || null, userId],
    );

    // Auto-post payment
    await this.post(companyId, result.rows[0].id, userId);

    return this.findOne(companyId, result.rows[0].id);
  }

  async findAll(companyId: string, filters?: { direction?: string; party_type?: string; start_date?: string; end_date?: string }) {
    let query = `SELECT p.*, 
      CASE WHEN p.party_type = 'customer' THEN c.name ELSE s.name END as party_name
      FROM public.payments p
      LEFT JOIN public.customers c ON p.party_type = 'customer' AND p.party_id = c.id
      LEFT JOIN public.suppliers s ON p.party_type = 'supplier' AND p.party_id = s.id
      WHERE p.company_id = $1`;
    const params: any[] = [companyId];
    let paramCount = 2;

    if (filters?.direction) {
      query += ` AND p.direction = $${paramCount++}`;
      params.push(filters.direction);
    }
    if (filters?.party_type) {
      query += ` AND p.party_type = $${paramCount++}`;
      params.push(filters.party_type);
    }
    if (filters?.start_date) {
      query += ` AND p.payment_date >= $${paramCount++}`;
      params.push(filters.start_date);
    }
    if (filters?.end_date) {
      query += ` AND p.payment_date <= $${paramCount++}`;
      params.push(filters.end_date);
    }

    query += ' ORDER BY p.payment_date DESC, p.created_at DESC';
    const result = await this.pool.query(query, params);
    return result.rows;
  }

  async findOne(companyId: string, id: string) {
    const result = await this.pool.query(
      `SELECT p.*, 
       CASE WHEN p.party_type = 'customer' THEN c.name ELSE s.name END as party_name
       FROM public.payments p
       LEFT JOIN public.customers c ON p.party_type = 'customer' AND p.party_id = c.id
       LEFT JOIN public.suppliers s ON p.party_type = 'supplier' AND p.party_id = s.id
       WHERE p.id = $1 AND p.company_id = $2`,
      [id, companyId],
    );

    if (result.rows.length === 0) {
      throw new NotFoundException('Payment not found');
    }

    return result.rows[0];
  }

  async update(companyId: string, id: string, updatePaymentDto: UpdatePaymentDto, userId: string) {
    const payment = await this.findOne(companyId, id);
    if (payment.status === 'posted') {
      throw new BadRequestException('Cannot update posted payment');
    }

    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    Object.entries(updatePaymentDto).forEach(([key, value]) => {
      if (value !== undefined) {
        updates.push(`${key} = $${paramCount++}`);
        values.push(value);
      }
    });

    if (updates.length === 0) {
      return payment;
    }

    updates.push('updated_at = NOW()');
    values.push(id, companyId);

    const result = await this.pool.query(
      `UPDATE public.payments SET ${updates.join(', ')} WHERE id = $${paramCount++} AND company_id = $${paramCount++} RETURNING *`,
      values,
    );

    return result.rows[0];
  }

  async remove(companyId: string, id: string) {
    const payment = await this.findOne(companyId, id);
    if (payment.status === 'posted') {
      throw new BadRequestException('Cannot delete posted payment');
    }
    await this.pool.query('DELETE FROM public.payments WHERE id = $1 AND company_id = $2', [id, companyId]);
  }

  async post(companyId: string, id: string, userId: string) {
    return this.postingService.postPayment(companyId, id, userId);
  }
}

