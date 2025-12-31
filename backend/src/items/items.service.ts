import { Injectable, NotFoundException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { CreateItemDto } from './dto/create-item.dto';
import { UpdateItemDto } from './dto/update-item.dto';

@Injectable()
export class ItemsService {
  constructor(@Inject('DATABASE_POOL') private pool: Pool) {}

  async create(companyId: string, createItemDto: CreateItemDto) {
    const {
      sku,
      barcode,
      name,
      unit,
      is_stocked,
      sales_price,
      purchase_price,
      default_vat_rate_id,
      reorder_level,
      is_active,
    } = createItemDto;

    const result = await this.pool.query(
      `INSERT INTO public.items (
        company_id, sku, barcode, name, unit, is_stocked, sales_price, purchase_price,
        default_vat_rate_id, reorder_level, is_active, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
      RETURNING *`,
      [
        companyId,
        sku || null,
        barcode || null,
        name,
        unit || 'ea',
        is_stocked !== undefined ? is_stocked : true,
        sales_price,
        purchase_price,
        default_vat_rate_id || null,
        reorder_level || 0,
        is_active !== undefined ? is_active : true,
      ],
    );

    return result.rows[0];
  }

  async findAll(companyId: string, search?: string) {
    let query = `
      SELECT i.*, 
             COALESCE(SUM(im.qty), 0) as stock_on_hand
      FROM public.items i
      LEFT JOIN public.inventory_movements im ON i.id = im.item_id AND im.company_id = $1
      WHERE i.company_id = $1
    `;
    const params: any[] = [companyId];

    if (search) {
      query += ' AND (i.name ILIKE $2 OR i.sku ILIKE $2 OR i.barcode ILIKE $2)';
      params.push(`%${search}%`);
      query += ' GROUP BY i.id';
    } else {
      query += ' GROUP BY i.id';
    }

    query += ' ORDER BY i.name';

    const result = await this.pool.query(query, params);
    return result.rows;
  }

  async findOne(companyId: string, id: string) {
    const result = await this.pool.query(
      `SELECT i.*, 
              COALESCE(SUM(im.qty), 0) as stock_on_hand
       FROM public.items i
       LEFT JOIN public.inventory_movements im ON i.id = im.item_id AND im.company_id = $1
       WHERE i.id = $2 AND i.company_id = $1
       GROUP BY i.id`,
      [companyId, id],
    );

    if (result.rows.length === 0) {
      throw new NotFoundException('Item not found');
    }

    return result.rows[0];
  }

  async update(companyId: string, id: string, updateItemDto: UpdateItemDto) {
    await this.findOne(companyId, id);

    const {
      sku,
      barcode,
      name,
      unit,
      is_stocked,
      sales_price,
      purchase_price,
      default_vat_rate_id,
      reorder_level,
      is_active,
    } = updateItemDto;

    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (sku !== undefined) {
      updates.push(`sku = $${paramCount++}`);
      values.push(sku);
    }
    if (barcode !== undefined) {
      updates.push(`barcode = $${paramCount++}`);
      values.push(barcode);
    }
    if (name !== undefined) {
      updates.push(`name = $${paramCount++}`);
      values.push(name);
    }
    if (unit !== undefined) {
      updates.push(`unit = $${paramCount++}`);
      values.push(unit);
    }
    if (is_stocked !== undefined) {
      updates.push(`is_stocked = $${paramCount++}`);
      values.push(is_stocked);
    }
    if (sales_price !== undefined) {
      updates.push(`sales_price = $${paramCount++}`);
      values.push(sales_price);
    }
    if (purchase_price !== undefined) {
      updates.push(`purchase_price = $${paramCount++}`);
      values.push(purchase_price);
    }
    if (default_vat_rate_id !== undefined) {
      updates.push(`default_vat_rate_id = $${paramCount++}`);
      values.push(default_vat_rate_id);
    }
    if (reorder_level !== undefined) {
      updates.push(`reorder_level = $${paramCount++}`);
      values.push(reorder_level);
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
      `UPDATE public.items 
       SET ${updates.join(', ')}
       WHERE id = $${paramCount++} AND company_id = $${paramCount++}
       RETURNING *`,
      values,
    );

    return result.rows[0];
  }

  async remove(companyId: string, id: string) {
    await this.findOne(companyId, id);
    await this.pool.query('DELETE FROM public.items WHERE id = $1 AND company_id = $2', [
      id,
      companyId,
    ]);
  }

  async getStockOnHand(companyId: string, itemId: string): Promise<number> {
    const result = await this.pool.query(
      `SELECT COALESCE(SUM(qty), 0) as stock_on_hand
       FROM public.inventory_movements
       WHERE company_id = $1 AND item_id = $2`,
      [companyId, itemId],
    );

    return parseFloat(result.rows[0].stock_on_hand || '0');
  }
}

