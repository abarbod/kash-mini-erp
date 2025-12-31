import { Injectable } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Pool } from 'pg';

@Injectable()
export class ReportsService {
  constructor(@Inject('DATABASE_POOL') private pool: Pool) {}

  async getTrialBalance(companyId: string, startDate?: string, endDate?: string) {
    let query = `
      SELECT * FROM public.v_trial_balance
      WHERE company_id = $1
    `;
    const params: any[] = [companyId];

    if (startDate || endDate) {
      // Need to filter by date range on journal entries
      query = `
        SELECT
          je.company_id,
          jl.account_id,
          a.code as account_code,
          a.name as account_name,
          a.category as account_category,
          sum(jl.debit) as total_debit,
          sum(jl.credit) as total_credit,
          (sum(jl.debit) - sum(jl.credit)) as net_balance
        FROM public.journal_entries je
        JOIN public.journal_lines jl ON jl.entry_id = je.id
        JOIN public.accounts a ON a.id = jl.account_id
        WHERE je.company_id = $1 AND je.status = 'posted'
      `;

      let paramCount = 2;
      if (startDate) {
        query += ` AND je.entry_date >= $${paramCount++}`;
        params.push(startDate);
      }
      if (endDate) {
        query += ` AND je.entry_date <= $${paramCount++}`;
        params.push(endDate);
      }

      query += ' GROUP BY je.company_id, jl.account_id, a.code, a.name, a.category ORDER BY a.code';
    }

    const result = await this.pool.query(query, params);
    return result.rows;
  }

  async getGeneralLedger(companyId: string, accountId?: string, startDate?: string, endDate?: string) {
    let query = `
      SELECT * FROM public.v_general_ledger
      WHERE company_id = $1
    `;
    const params: any[] = [companyId];
    let paramCount = 2;

    if (accountId) {
      query += ` AND account_id = $${paramCount++}`;
      params.push(accountId);
    }

    if (startDate) {
      query += ` AND entry_date >= $${paramCount++}`;
      params.push(startDate);
    }

    if (endDate) {
      query += ` AND entry_date <= $${paramCount++}`;
      params.push(endDate);
    }

    query += ' ORDER BY entry_date, entry_no';

    const result = await this.pool.query(query, params);
    return result.rows;
  }

  async getInventoryReport(companyId: string) {
    const result = await this.pool.query(
      `SELECT 
        i.id, i.sku, i.barcode, i.name, i.unit, i.sales_price, i.purchase_price,
        COALESCE(SUM(im.qty), 0) as stock_on_hand,
        COALESCE(SUM(im.qty * im.unit_cost), 0) as inventory_value
       FROM public.items i
       LEFT JOIN public.inventory_movements im ON i.id = im.item_id AND im.company_id = $1
       WHERE i.company_id = $1 AND i.is_stocked = true
       GROUP BY i.id, i.sku, i.barcode, i.name, i.unit, i.sales_price, i.purchase_price
       ORDER BY i.name`,
      [companyId],
    );

    return result.rows;
  }
}

