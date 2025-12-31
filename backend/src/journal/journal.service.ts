import { Injectable, BadRequestException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Pool } from 'pg';

export interface JournalLine {
  account_id: string;
  debit: number;
  credit: number;
  memo?: string;
}

export interface CreateJournalEntryParams {
  companyId: string;
  entryDate: Date;
  description?: string;
  sourceType?: string;
  sourceId?: string;
  lines: JournalLine[];
  userId?: string;
}

@Injectable()
export class JournalService {
  constructor(@Inject('DATABASE_POOL') private pool: Pool) {}

  async generateEntryNumber(companyId: string): Promise<string> {
    // Get the last entry number for this company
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
      // Extract number from format like JE-001 or JE-1
      const match = lastEntryNo.match(/JE-(\d+)/);
      if (match) {
        nextNum = parseInt(match[1], 10) + 1;
      }
    }

    return `JE-${nextNum.toString().padStart(6, '0')}`;
  }

  async createEntry(params: CreateJournalEntryParams) {
    const { companyId, entryDate, description, sourceType, sourceId, lines, userId } = params;

    // Validate debits = credits
    const totalDebit = lines.reduce((sum, line) => sum + (line.debit || 0), 0);
    const totalCredit = lines.reduce((sum, line) => sum + (line.credit || 0), 0);

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      // Allow small rounding differences
      throw new BadRequestException(
        `Journal entry is not balanced. Debit: ${totalDebit}, Credit: ${totalCredit}`,
      );
    }

    // Validate all accounts exist and are posting accounts
    const accountIds = lines.map((line) => line.account_id);
    const accountsResult = await this.pool.query(
      `SELECT id, is_posting, code, name FROM public.accounts 
       WHERE id = ANY($1) AND company_id = $2`,
      [accountIds, companyId],
    );

    if (accountsResult.rows.length !== accountIds.length) {
      throw new BadRequestException('One or more accounts not found');
    }

    const nonPostingAccounts = accountsResult.rows.filter((acc) => !acc.is_posting);
    if (nonPostingAccounts.length > 0) {
      throw new BadRequestException(
        `Cannot post to non-posting accounts: ${nonPostingAccounts.map((a) => a.code).join(', ')}`,
      );
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // Generate entry number
      const entryNo = await this.generateEntryNumber(companyId);

      // Create journal entry
      const entryResult = await client.query(
        `INSERT INTO public.journal_entries (
          company_id, entry_no, entry_date, status, source_type, source_id,
          description, created_by, posted_at, created_at, updated_at
        )
        VALUES ($1, $2, $3, 'posted', $4, $5, $6, $7, NOW(), NOW(), NOW())
        RETURNING *`,
        [companyId, entryNo, entryDate, sourceType || null, sourceId || null, description || null, userId || null],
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

      // Fetch the complete entry with lines
      return this.getEntryWithLines(companyId, entryId);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getEntryWithLines(companyId: string, entryId: string) {
    const entryResult = await this.pool.query(
      'SELECT * FROM public.journal_entries WHERE id = $1 AND company_id = $2',
      [entryId, companyId],
    );

    if (entryResult.rows.length === 0) {
      return null;
    }

    const linesResult = await this.pool.query(
      `SELECT jl.*, a.code as account_code, a.name as account_name
       FROM public.journal_lines jl
       JOIN public.accounts a ON jl.account_id = a.id
       WHERE jl.entry_id = $1 AND jl.company_id = $2
       ORDER BY jl.id`,
      [entryId, companyId],
    );

    return {
      ...entryResult.rows[0],
      lines: linesResult.rows,
    };
  }

  async findEntriesBySource(companyId: string, sourceType: string, sourceId: string) {
    const result = await this.pool.query(
      `SELECT * FROM public.journal_entries
       WHERE company_id = $1 AND source_type = $2 AND source_id = $3
       ORDER BY created_at DESC`,
      [companyId, sourceType, sourceId],
    );

    return result.rows;
  }
}

