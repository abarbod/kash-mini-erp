import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { CreateJournalEntryDto } from './dto/create-journal-entry.dto';
import { UpdateJournalEntryDto } from './dto/update-journal-entry.dto';
import { JournalService } from '../journal/journal.service';

@Injectable()
export class JournalEntriesService {
  constructor(
    @Inject('DATABASE_POOL') private pool: Pool,
    private journalService: JournalService,
  ) {}

  async generateEntryNumber(companyId: string): Promise<string> {
    const result = await this.pool.query(
      `SELECT entry_no FROM public.journal_entries 
       WHERE company_id = $1 
       ORDER BY created_at DESC 
       LIMIT 1`,
      [companyId],
    );

    let nextNum = 1;
    if (result.rows.length > 0) {
      const lastEntryNo = result.rows[0].entry_no;
      const match = lastEntryNo.match(/JE-(\d+)/);
      if (match) {
        nextNum = parseInt(match[1], 10) + 1;
      }
    }

    return `JE-${nextNum.toString().padStart(6, '0')}`;
  }

  async create(companyId: string, createDto: CreateJournalEntryDto, userId: string) {
    const { entry_date, description, lines } = createDto;

    // Validate debits = credits
    const totalDebit = lines.reduce((sum, line) => sum + (line.debit || 0), 0);
    const totalCredit = lines.reduce((sum, line) => sum + (line.credit || 0), 0);

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      throw new BadRequestException(
        `Journal entry is not balanced. Debit: ${totalDebit}, Credit: ${totalCredit}`,
      );
    }

    // Validate accounts
    const accountIds = lines.map((line) => line.account_id);
    const accountsResult = await this.pool.query(
      `SELECT id, is_posting, code, name FROM public.accounts 
       WHERE id = ANY($1) AND company_id = $2`,
      [accountIds, companyId],
    );

    if (accountsResult.rows.length !== accountIds.length) {
      throw new BadRequestException('One or more accounts not found');
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const entryNo = await this.generateEntryNumber(companyId);

      // Create journal entry as draft
      const entryResult = await client.query(
        `INSERT INTO public.journal_entries (
          company_id, entry_no, entry_date, status, source_type, source_id,
          description, created_by, created_at, updated_at
        )
        VALUES ($1, $2, $3, 'draft', 'adjustment', NULL, $4, $5, NOW(), NOW())
        RETURNING *`,
        [companyId, entryNo, entry_date, description || null, userId],
      );

      const entryId = entryResult.rows[0].id;

      // Create journal lines
      for (const line of lines) {
        await client.query(
          `INSERT INTO public.journal_lines (
            company_id, entry_id, account_id, debit, credit, memo, created_at, updated_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())`,
          [
            companyId,
            entryId,
            line.account_id,
            line.debit || 0,
            line.credit || 0,
            line.memo || null,
          ],
        );
      }

      await client.query('COMMIT');

      return this.findOne(companyId, entryId);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async findAll(companyId: string, filters?: { status?: string; start_date?: string; end_date?: string }) {
    let query = `
      SELECT je.*, u.email as created_by_email
      FROM public.journal_entries je
      LEFT JOIN auth.users u ON je.created_by = u.id
      WHERE je.company_id = $1
    `;
    const params: any[] = [companyId];
    let paramCount = 2;

    if (filters?.status) {
      query += ` AND je.status = $${paramCount++}`;
      params.push(filters.status);
    }
    if (filters?.start_date) {
      query += ` AND je.entry_date >= $${paramCount++}`;
      params.push(filters.start_date);
    }
    if (filters?.end_date) {
      query += ` AND je.entry_date <= $${paramCount++}`;
      params.push(filters.end_date);
    }

    query += ' ORDER BY je.entry_date DESC, je.created_at DESC';

    const result = await this.pool.query(query, params);
    return result.rows;
  }

  async findOne(companyId: string, id: string) {
    const entryResult = await this.pool.query(
      `SELECT je.*, u.email as created_by_email
       FROM public.journal_entries je
       LEFT JOIN auth.users u ON je.created_by = u.id
       WHERE je.id = $1 AND je.company_id = $2`,
      [id, companyId],
    );

    if (entryResult.rows.length === 0) {
      throw new NotFoundException('Journal entry not found');
    }

    const entry = entryResult.rows[0];

    const linesResult = await this.pool.query(
      `SELECT jl.*, a.code as account_code, a.name as account_name
       FROM public.journal_lines jl
       JOIN public.accounts a ON jl.account_id = a.id
       WHERE jl.entry_id = $1 AND jl.company_id = $2
       ORDER BY jl.created_at`,
      [id, companyId],
    );

    return {
      ...entry,
      lines: linesResult.rows,
    };
  }

  async update(companyId: string, id: string, updateDto: UpdateJournalEntryDto, userId: string) {
    const entry = await this.findOne(companyId, id);

    if (entry.status === 'posted') {
      throw new BadRequestException('Cannot update posted journal entry');
    }

    const { entry_date, description, lines } = updateDto;

    // If lines are provided, validate balance
    if (lines) {
      const totalDebit = lines.reduce((sum, line) => sum + (line.debit || 0), 0);
      const totalCredit = lines.reduce((sum, line) => sum + (line.credit || 0), 0);

      if (Math.abs(totalDebit - totalCredit) > 0.01) {
        throw new BadRequestException(
          `Journal entry is not balanced. Debit: ${totalDebit}, Credit: ${totalCredit}`,
        );
      }

      // Validate accounts if lines are provided
      const accountIds = lines.map((line) => line.account_id);
      const accountsResult = await this.pool.query(
        `SELECT id FROM public.accounts 
         WHERE id = ANY($1) AND company_id = $2`,
        [accountIds, companyId],
      );

      if (accountsResult.rows.length !== accountIds.length) {
        throw new BadRequestException('One or more accounts not found');
      }
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // Update entry
      const updates: string[] = [];
      const values: any[] = [];
      let paramCount = 1;

      if (entry_date !== undefined) {
        updates.push(`entry_date = $${paramCount++}`);
        values.push(entry_date);
      }
      if (description !== undefined) {
        updates.push(`description = $${paramCount++}`);
        values.push(description);
      }

      if (updates.length > 0) {
        values.push(id, companyId);
        await client.query(
          `UPDATE public.journal_entries 
           SET ${updates.join(', ')}, updated_at = NOW()
           WHERE id = $${paramCount++} AND company_id = $${paramCount++}`,
          values,
        );
      }

      // Update lines if provided
      if (lines) {
        // Delete existing lines
        await client.query(
          'DELETE FROM public.journal_lines WHERE entry_id = $1 AND company_id = $2',
          [id, companyId],
        );

        // Insert new lines
        for (const line of lines) {
          await client.query(
            `INSERT INTO public.journal_lines (
              company_id, entry_id, account_id, debit, credit, memo, created_at, updated_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())`,
            [
              companyId,
              id,
              line.account_id,
              line.debit || 0,
              line.credit || 0,
              line.memo || null,
            ],
          );
        }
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
    const entry = await this.findOne(companyId, id);

    if (entry.status === 'posted') {
      throw new BadRequestException('Cannot delete posted journal entry');
    }

    await this.pool.query(
      'DELETE FROM public.journal_entries WHERE id = $1 AND company_id = $2',
      [id, companyId],
    );
  }

  async post(companyId: string, id: string, userId: string) {
    const entry = await this.findOne(companyId, id);

    if (entry.status === 'posted') {
      throw new BadRequestException('Journal entry is already posted');
    }

    // Validate balance
    const totalDebit = entry.lines.reduce((sum: number, line: any) => sum + parseFloat(line.debit || 0), 0);
    const totalCredit = entry.lines.reduce((sum: number, line: any) => sum + parseFloat(line.credit || 0), 0);

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      throw new BadRequestException(
        `Journal entry is not balanced. Debit: ${totalDebit}, Credit: ${totalCredit}`,
      );
    }

    // Validate all accounts are posting accounts
    const accountIds = entry.lines.map((line: any) => line.account_id);
    const accountsResult = await this.pool.query(
      `SELECT id, is_posting, code FROM public.accounts 
       WHERE id = ANY($1) AND company_id = $2`,
      [accountIds, companyId],
    );

    const nonPostingAccounts = accountsResult.rows.filter((acc) => !acc.is_posting);
    if (nonPostingAccounts.length > 0) {
      throw new BadRequestException(
        `Cannot post to non-posting accounts: ${nonPostingAccounts.map((a) => a.code).join(', ')}`,
      );
    }

    // Update status to posted
    await this.pool.query(
      `UPDATE public.journal_entries 
       SET status = 'posted', posted_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND company_id = $2`,
      [id, companyId],
    );

    return this.findOne(companyId, id);
  }
}

