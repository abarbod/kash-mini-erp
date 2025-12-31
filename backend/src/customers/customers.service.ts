import { Injectable, NotFoundException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';

@Injectable()
export class CustomersService {
  constructor(@Inject('DATABASE_POOL') private pool: Pool) {}

  async create(companyId: string, createCustomerDto: CreateCustomerDto) {
    const { name, vat_number, phone, email, address, is_active } = createCustomerDto;

    const result = await this.pool.query(
      `INSERT INTO public.customers (company_id, name, vat_number, phone, email, address, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
       RETURNING *`,
      [companyId, name, vat_number || null, phone || null, email || null, address || null, is_active !== undefined ? is_active : true],
    );

    return result.rows[0];
  }

  async findAll(companyId: string, search?: string) {
    let query = 'SELECT * FROM public.customers WHERE company_id = $1';
    const params: any[] = [companyId];

    if (search) {
      query += ' AND (name ILIKE $2 OR email ILIKE $2 OR phone ILIKE $2)';
      params.push(`%${search}%`);
    }

    query += ' ORDER BY name';

    const result = await this.pool.query(query, params);
    return result.rows;
  }

  async findOne(companyId: string, id: string) {
    const result = await this.pool.query(
      'SELECT * FROM public.customers WHERE id = $1 AND company_id = $2',
      [id, companyId],
    );

    if (result.rows.length === 0) {
      throw new NotFoundException('Customer not found');
    }

    return result.rows[0];
  }

  async update(companyId: string, id: string, updateCustomerDto: UpdateCustomerDto) {
    await this.findOne(companyId, id);

    const { name, vat_number, phone, email, address, is_active } = updateCustomerDto;
    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (name !== undefined) {
      updates.push(`name = $${paramCount++}`);
      values.push(name);
    }
    if (vat_number !== undefined) {
      updates.push(`vat_number = $${paramCount++}`);
      values.push(vat_number);
    }
    if (phone !== undefined) {
      updates.push(`phone = $${paramCount++}`);
      values.push(phone);
    }
    if (email !== undefined) {
      updates.push(`email = $${paramCount++}`);
      values.push(email);
    }
    if (address !== undefined) {
      updates.push(`address = $${paramCount++}`);
      values.push(address);
    }
    if (is_active !== undefined) {
      updates.push(`is_active = $${paramCount++}`);
      values.push(is_active);
    }

    if (updates.length === 0) {
      return this.findOne(companyId, id);
    }

    updates.push(`updated_at = NOW()`);
    values.push(id, companyId);

    const result = await this.pool.query(
      `UPDATE public.customers 
       SET ${updates.join(', ')}
       WHERE id = $${paramCount++} AND company_id = $${paramCount++}
       RETURNING *`,
      values,
    );

    return result.rows[0];
  }

  async remove(companyId: string, id: string) {
    await this.findOne(companyId, id);
    await this.pool.query(
      'DELETE FROM public.customers WHERE id = $1 AND company_id = $2',
      [id, companyId],
    );
  }
}

