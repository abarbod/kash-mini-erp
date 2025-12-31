import { Injectable, NotFoundException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { CreateVatRateDto } from './dto/create-vat-rate.dto';
import { UpdateVatRateDto } from './dto/update-vat-rate.dto';

@Injectable()
export class VatRatesService {
  constructor(@Inject('DATABASE_POOL') private pool: Pool) {}

  async create(companyId: string, createVatRateDto: CreateVatRateDto) {
    const { name, rate, is_default } = createVatRateDto;

    // If setting as default, unset other defaults
    if (is_default) {
      await this.pool.query(
        'UPDATE public.vat_rates SET is_default = false WHERE company_id = $1',
        [companyId],
      );
    }

    const result = await this.pool.query(
      `INSERT INTO public.vat_rates (company_id, name, rate, is_default, created_at, updated_at)
       VALUES ($1, $2, $3, $4, NOW(), NOW())
       RETURNING *`,
      [companyId, name, rate, is_default || false],
    );

    return result.rows[0];
  }

  async findAll(companyId: string) {
    const result = await this.pool.query(
      'SELECT * FROM public.vat_rates WHERE company_id = $1 ORDER BY is_default DESC, name',
      [companyId],
    );
    return result.rows;
  }

  async findOne(companyId: string, id: string) {
    const result = await this.pool.query(
      'SELECT * FROM public.vat_rates WHERE id = $1 AND company_id = $2',
      [id, companyId],
    );

    if (result.rows.length === 0) {
      throw new NotFoundException('VAT rate not found');
    }

    return result.rows[0];
  }

  async update(companyId: string, id: string, updateVatRateDto: UpdateVatRateDto) {
    const existing = await this.findOne(companyId, id);
    const { name, rate, is_default } = updateVatRateDto;

    // If setting as default, unset other defaults
    if (is_default && !existing.is_default) {
      await this.pool.query(
        'UPDATE public.vat_rates SET is_default = false WHERE company_id = $1 AND id != $2',
        [companyId, id],
      );
    }

    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (name !== undefined) {
      updates.push(`name = $${paramCount++}`);
      values.push(name);
    }
    if (rate !== undefined) {
      updates.push(`rate = $${paramCount++}`);
      values.push(rate);
    }
    if (is_default !== undefined) {
      updates.push(`is_default = $${paramCount++}`);
      values.push(is_default);
    }

    if (updates.length === 0) {
      return existing;
    }

    updates.push(`updated_at = NOW()`);
    values.push(id, companyId);

    const result = await this.pool.query(
      `UPDATE public.vat_rates 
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
      'DELETE FROM public.vat_rates WHERE id = $1 AND company_id = $2',
      [id, companyId],
    );
  }
}

