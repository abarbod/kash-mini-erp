import { Injectable, NotFoundException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { UpdateAccountingSettingsDto } from './dto/update-accounting-settings.dto';

@Injectable()
export class CompanyAccountingSettingsService {
  constructor(@Inject('DATABASE_POOL') private pool: Pool) {}

  async findOne(companyId: string) {
    const result = await this.pool.query(
      'SELECT * FROM public.company_accounting_settings WHERE company_id = $1',
      [companyId],
    );

    if (result.rows.length === 0) {
      return null;
    }

    return result.rows[0];
  }

  async createOrUpdate(companyId: string, updateDto: UpdateAccountingSettingsDto) {
    const existing = await this.findOne(companyId);

    if (existing) {
      // Update existing
      const result = await this.pool.query(
        `UPDATE public.company_accounting_settings
         SET ar_account_id = $1,
             ap_account_id = $2,
             cash_account_id = $3,
             sales_account_id = $4,
             cogs_account_id = $5,
             inventory_account_id = $6,
             vat_output_account_id = $7,
             vat_input_account_id = $8,
             updated_at = NOW()
         WHERE company_id = $9
         RETURNING *`,
        [
          updateDto.ar_account_id,
          updateDto.ap_account_id,
          updateDto.cash_account_id,
          updateDto.sales_account_id,
          updateDto.cogs_account_id,
          updateDto.inventory_account_id,
          updateDto.vat_output_account_id,
          updateDto.vat_input_account_id,
          companyId,
        ],
      );

      return result.rows[0];
    } else {
      // Create new
      const result = await this.pool.query(
        `INSERT INTO public.company_accounting_settings (
          company_id, ar_account_id, ap_account_id, cash_account_id,
          sales_account_id, cogs_account_id, inventory_account_id,
          vat_output_account_id, vat_input_account_id, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
        RETURNING *`,
        [
          companyId,
          updateDto.ar_account_id,
          updateDto.ap_account_id,
          updateDto.cash_account_id,
          updateDto.sales_account_id,
          updateDto.cogs_account_id,
          updateDto.inventory_account_id,
          updateDto.vat_output_account_id,
          updateDto.vat_input_account_id,
        ],
      );

      return result.rows[0];
    }
  }
}

