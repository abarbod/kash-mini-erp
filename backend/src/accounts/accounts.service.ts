import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';

@Injectable()
export class AccountsService {
  constructor(@Inject('DATABASE_POOL') private pool: Pool) {}

  async create(companyId: string, createAccountDto: CreateAccountDto) {
    const { code, name, category, is_posting, parent_id, sort_order, is_active } =
      createAccountDto;

    // Check if code already exists for this company
    const existingCode = await this.pool.query(
      'SELECT id FROM public.accounts WHERE company_id = $1 AND code = $2',
      [companyId, code],
    );

    if (existingCode.rows.length > 0) {
      throw new BadRequestException('Account code already exists');
    }

    // Validate parent if provided
    if (parent_id) {
      const parent = await this.pool.query(
        'SELECT id FROM public.accounts WHERE id = $1 AND company_id = $2',
        [parent_id, companyId],
      );

      if (parent.rows.length === 0) {
        throw new NotFoundException('Parent account not found');
      }
    }

    const result = await this.pool.query(
      `INSERT INTO public.accounts (
        company_id, code, name, category, is_posting, parent_id, sort_order, is_active,
        mapping, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, '{}', NOW(), NOW())
      RETURNING *`,
      [
        companyId,
        code,
        name,
        category,
        is_posting !== undefined ? is_posting : true,
        parent_id || null,
        sort_order || 0,
        is_active !== undefined ? is_active : true,
      ],
    );

    return result.rows[0];
  }

  async findAll(companyId: string) {
    const result = await this.pool.query(
      `SELECT * FROM public.accounts 
       WHERE company_id = $1 
       ORDER BY sort_order, code`,
      [companyId],
    );
    return result.rows;
  }

  async findOne(companyId: string, id: string) {
    const result = await this.pool.query(
      'SELECT * FROM public.accounts WHERE id = $1 AND company_id = $2',
      [id, companyId],
    );

    if (result.rows.length === 0) {
      throw new NotFoundException('Account not found');
    }

    return result.rows[0];
  }

  async findByCode(companyId: string, code: string) {
    const result = await this.pool.query(
      'SELECT * FROM public.accounts WHERE code = $1 AND company_id = $2',
      [code, companyId],
    );

    if (result.rows.length === 0) {
      throw new NotFoundException('Account not found');
    }

    return result.rows[0];
  }

  async update(companyId: string, id: string, updateAccountDto: UpdateAccountDto) {
    await this.findOne(companyId, id);

    const { code, name, category, is_posting, parent_id, sort_order, is_active } =
      updateAccountDto;

    // Check if code already exists (excluding current account)
    if (code) {
      const existingCode = await this.pool.query(
        'SELECT id FROM public.accounts WHERE company_id = $1 AND code = $2 AND id != $3',
        [companyId, code, id],
      );

      if (existingCode.rows.length > 0) {
        throw new BadRequestException('Account code already exists');
      }
    }

    // Validate parent if provided
    if (parent_id) {
      const parent = await this.pool.query(
        'SELECT id FROM public.accounts WHERE id = $1 AND company_id = $2 AND id != $3',
        [parent_id, companyId, id],
      );

      if (parent.rows.length === 0) {
        throw new NotFoundException('Parent account not found');
      }

      // Prevent circular reference
      if (parent_id === id) {
        throw new BadRequestException('Account cannot be its own parent');
      }
    }

    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (code !== undefined) {
      updates.push(`code = $${paramCount++}`);
      values.push(code);
    }
    if (name !== undefined) {
      updates.push(`name = $${paramCount++}`);
      values.push(name);
    }
    if (category !== undefined) {
      updates.push(`category = $${paramCount++}`);
      values.push(category);
    }
    if (is_posting !== undefined) {
      updates.push(`is_posting = $${paramCount++}`);
      values.push(is_posting);
    }
    if (parent_id !== undefined) {
      updates.push(`parent_id = $${paramCount++}`);
      values.push(parent_id);
    }
    if (sort_order !== undefined) {
      updates.push(`sort_order = $${paramCount++}`);
      values.push(sort_order);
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
      `UPDATE public.accounts 
       SET ${updates.join(', ')}
       WHERE id = $${paramCount++} AND company_id = $${paramCount++}
       RETURNING *`,
      values,
    );

    return result.rows[0];
  }

  async remove(companyId: string, id: string) {
    const account = await this.findOne(companyId, id);

    // Check if account has children
    const children = await this.pool.query(
      'SELECT id FROM public.accounts WHERE parent_id = $1 AND company_id = $2',
      [id, companyId],
    );

    if (children.rows.length > 0) {
      throw new BadRequestException('Cannot delete account with child accounts');
    }

    // Check if account is used in journal lines
    const journalUsage = await this.pool.query(
      'SELECT id FROM public.journal_lines WHERE account_id = $1 AND company_id = $2 LIMIT 1',
      [id, companyId],
    );

    if (journalUsage.rows.length > 0) {
      throw new BadRequestException('Cannot delete account that has been used in transactions');
    }

    await this.pool.query('DELETE FROM public.accounts WHERE id = $1 AND company_id = $2', [
      id,
      companyId,
    ]);
  }
}

