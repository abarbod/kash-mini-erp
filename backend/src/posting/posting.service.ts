import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { JournalService, JournalLine } from '../journal/journal.service';
import { AccountsService } from '../accounts/accounts.service';
import { CompanyAccountingSettingsService } from '../company-accounting-settings/company-accounting-settings.service';
import { ItemsService } from '../items/items.service';

@Injectable()
export class PostingService {
  constructor(
    @Inject('DATABASE_POOL') private pool: Pool,
    private journalService: JournalService,
    private accountsService: AccountsService,
    private accountingSettingsService: CompanyAccountingSettingsService,
    private itemsService: ItemsService,
  ) {}

  async postInvoice(companyId: string, invoiceId: string, userId: string) {
    // Get invoice with lines
    const invoiceResult = await this.pool.query(
      `SELECT i.*, c.name as customer_name
       FROM public.invoices i
       JOIN public.customers c ON i.customer_id = c.id
       WHERE i.id = $1 AND i.company_id = $2`,
      [invoiceId, companyId],
    );

    if (invoiceResult.rows.length === 0) {
      throw new NotFoundException('Invoice not found');
    }

    const invoice = invoiceResult.rows[0];

    if (invoice.status === 'posted') {
      throw new BadRequestException('Invoice is already posted');
    }

    // Check if already posted (prevent double posting)
    const existingEntries = await this.journalService.findEntriesBySource(
      companyId,
      'invoice',
      invoiceId,
    );

    if (existingEntries.length > 0 && existingEntries[0].status === 'posted') {
      throw new BadRequestException('Invoice is already posted');
    }

    // Get invoice lines
    const linesResult = await this.pool.query(
      `SELECT il.*, i.name as item_name, i.is_stocked, vr.rate as vat_rate
       FROM public.invoice_lines il
       LEFT JOIN public.items i ON il.item_id = i.id
       LEFT JOIN public.vat_rates vr ON il.vat_rate_id = vr.id
       WHERE il.invoice_id = $1 AND il.company_id = $2`,
      [invoiceId, companyId],
    );

    const invoiceLines = linesResult.rows;

    // Get accounting settings
    const accountingSettings = await this.accountingSettingsService.findOne(companyId);
    if (!accountingSettings) {
      throw new BadRequestException('Accounting settings not configured');
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // Build journal lines
      const journalLines: JournalLine[] = [];

      // Dr Accounts Receivable (or Cash for immediate payment)
      journalLines.push({
        account_id: accountingSettings.ar_account_id,
        debit: parseFloat(invoice.total),
        credit: 0,
        memo: `Invoice ${invoice.invoice_no}`,
      });

      // Cr Sales
      journalLines.push({
        account_id: accountingSettings.sales_account_id,
        debit: 0,
        credit: parseFloat(invoice.subtotal),
        memo: `Sales for invoice ${invoice.invoice_no}`,
      });

      // Cr VAT Output
      if (parseFloat(invoice.vat_total) > 0) {
        journalLines.push({
          account_id: accountingSettings.vat_output_account_id,
          debit: 0,
          credit: parseFloat(invoice.vat_total),
          memo: `VAT Output for invoice ${invoice.invoice_no}`,
        });
      }

      // COGS and Inventory adjustment for stocked items
      for (const line of invoiceLines) {
        if (line.is_stocked && line.item_id) {
          // Get last purchase cost (last_cost method)
          const lastCostResult = await client.query(
            `SELECT unit_cost 
             FROM public.inventory_movements
             WHERE company_id = $1 AND item_id = $2 AND qty > 0
             ORDER BY movement_date DESC, created_at DESC
             LIMIT 1`,
            [companyId, line.item_id],
          );

          let unitCost = 0;
          if (lastCostResult.rows.length > 0) {
            unitCost = parseFloat(lastCostResult.rows[0].unit_cost);
          }

          const cogsAmount = unitCost * parseFloat(line.qty);

          if (cogsAmount > 0) {
            // Dr COGS
            journalLines.push({
              account_id: accountingSettings.cogs_account_id,
              debit: cogsAmount,
              credit: 0,
              memo: `COGS for ${line.item_name || line.description}`,
            });

            // Cr Inventory
            journalLines.push({
              account_id: accountingSettings.inventory_account_id,
              debit: 0,
              credit: cogsAmount,
              memo: `Inventory reduction for ${line.item_name || line.description}`,
            });

            // Create inventory movement (negative qty)
            await client.query(
              `INSERT INTO public.inventory_movements (
                company_id, item_id, movement_date, source_type, source_id, qty, unit_cost, note, created_at, updated_at
              )
              VALUES ($1, $2, $3, 'invoice', $4, $5, $6, $7, NOW(), NOW())`,
              [
                companyId,
                line.item_id,
                invoice.invoice_date,
                invoiceId,
                -parseFloat(line.qty),
                unitCost,
                `Sale via invoice ${invoice.invoice_no}`,
              ],
            );
          }
        }
      }

      // Create journal entry
      await this.journalService.createEntry({
        companyId,
        entryDate: invoice.invoice_date,
        description: `Invoice ${invoice.invoice_no} - ${invoice.customer_name}`,
        sourceType: 'invoice',
        sourceId: invoiceId,
        lines: journalLines,
        userId,
      });

      // Update invoice status
      await client.query(
        `UPDATE public.invoices 
         SET status = 'posted', posted_at = NOW(), updated_at = NOW()
         WHERE id = $1 AND company_id = $2`,
        [invoiceId, companyId],
      );

      await client.query('COMMIT');

      return { success: true, message: 'Invoice posted successfully' };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async postPurchase(companyId: string, purchaseId: string, userId: string) {
    // Get purchase with lines
    const purchaseResult = await this.pool.query(
      `SELECT p.*, s.name as supplier_name
       FROM public.purchases p
       JOIN public.suppliers s ON p.supplier_id = s.id
       WHERE p.id = $1 AND p.company_id = $2`,
      [purchaseId, companyId],
    );

    if (purchaseResult.rows.length === 0) {
      throw new NotFoundException('Purchase not found');
    }

    const purchase = purchaseResult.rows[0];

    if (purchase.status === 'posted') {
      throw new BadRequestException('Purchase is already posted');
    }

    // Check if already posted
    const existingEntries = await this.journalService.findEntriesBySource(
      companyId,
      'purchase',
      purchaseId,
    );

    if (existingEntries.length > 0 && existingEntries[0].status === 'posted') {
      throw new BadRequestException('Purchase is already posted');
    }

    // Get purchase lines
    const linesResult = await this.pool.query(
      `SELECT pl.*, i.name as item_name, i.is_stocked, vr.rate as vat_rate
       FROM public.purchase_lines pl
       LEFT JOIN public.items i ON pl.item_id = i.id
       LEFT JOIN public.vat_rates vr ON pl.vat_rate_id = vr.id
       WHERE pl.purchase_id = $1 AND pl.company_id = $2`,
      [purchaseId, companyId],
    );

    const purchaseLines = linesResult.rows;

    // Get accounting settings
    const accountingSettings = await this.accountingSettingsService.findOne(companyId);
    if (!accountingSettings) {
      throw new BadRequestException('Accounting settings not configured');
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // Build journal lines
      const journalLines: JournalLine[] = [];

      // For each purchase line, determine if it's inventory or expense
      for (const line of purchaseLines) {
        const lineAmount = parseFloat(line.line_subtotal);

        if (line.is_stocked && line.item_id) {
          // Stocked item - Dr Inventory
          journalLines.push({
            account_id: accountingSettings.inventory_account_id,
            debit: lineAmount,
            credit: 0,
            memo: `Purchase ${purchase.purchase_no} - ${line.item_name || line.description}`,
          });

          // Create inventory movement (positive qty)
          await client.query(
            `INSERT INTO public.inventory_movements (
              company_id, item_id, movement_date, source_type, source_id, qty, unit_cost, note, created_at, updated_at
            )
            VALUES ($1, $2, $3, 'purchase', $4, $5, $6, $7, NOW(), NOW())`,
            [
              companyId,
              line.item_id,
              purchase.purchase_date,
              purchaseId,
              parseFloat(line.qty),
              parseFloat(line.unit_cost),
              `Purchase via ${purchase.purchase_no}`,
            ],
          );
        } else {
          // Non-stocked item - Dr Expense (using a default expense account, or we need to add this to settings)
          // For MVP, use COGS account as expense account for non-stock purchases
          journalLines.push({
            account_id: accountingSettings.cogs_account_id,
            debit: lineAmount,
            credit: 0,
            memo: `Purchase ${purchase.purchase_no} - ${line.description}`,
          });
        }

        // Dr VAT Input (if any)
        if (parseFloat(line.line_vat) > 0) {
          journalLines.push({
            account_id: accountingSettings.vat_input_account_id,
            debit: parseFloat(line.line_vat),
            credit: 0,
            memo: `VAT Input for ${line.description}`,
          });
        }
      }

      // Cr Accounts Payable
      journalLines.push({
        account_id: accountingSettings.ap_account_id,
        debit: 0,
        credit: parseFloat(purchase.total),
        memo: `Purchase ${purchase.purchase_no} - ${purchase.supplier_name}`,
      });

      // Create journal entry
      await this.journalService.createEntry({
        companyId,
        entryDate: purchase.purchase_date,
        description: `Purchase ${purchase.purchase_no} - ${purchase.supplier_name}`,
        sourceType: 'purchase',
        sourceId: purchaseId,
        lines: journalLines,
        userId,
      });

      // Update purchase status
      await client.query(
        `UPDATE public.purchases 
         SET status = 'posted', posted_at = NOW(), updated_at = NOW()
         WHERE id = $1 AND company_id = $2`,
        [purchaseId, companyId],
      );

      await client.query('COMMIT');

      return { success: true, message: 'Purchase posted successfully' };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async postPayment(companyId: string, paymentId: string, userId: string) {
    const paymentResult = await this.pool.query(
      `SELECT p.*, 
       CASE WHEN p.party_type = 'customer' THEN c.name ELSE s.name END as party_name
       FROM public.payments p
       LEFT JOIN public.customers c ON p.party_type = 'customer' AND p.party_id = c.id
       LEFT JOIN public.suppliers s ON p.party_type = 'supplier' AND p.party_id = s.id
       WHERE p.id = $1 AND p.company_id = $2`,
      [paymentId, companyId],
    );

    if (paymentResult.rows.length === 0) {
      throw new NotFoundException('Payment not found');
    }

    const payment = paymentResult.rows[0];

    if (payment.status === 'posted') {
      throw new BadRequestException('Payment is already posted');
    }

    const accountingSettings = await this.accountingSettingsService.findOne(companyId);
    if (!accountingSettings) {
      throw new BadRequestException('Accounting settings not configured');
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const journalLines: JournalLine[] = [];
      const amount = parseFloat(payment.amount);

      if (payment.direction === 'in') {
        // Payment received from customer
        // Dr Cash/Bank
        journalLines.push({
          account_id: accountingSettings.cash_account_id,
          debit: amount,
          credit: 0,
          memo: `Payment ${payment.payment_no} from ${payment.party_name}`,
        });

        // Cr Accounts Receivable
        journalLines.push({
          account_id: accountingSettings.ar_account_id,
          debit: 0,
          credit: amount,
          memo: `Payment ${payment.payment_no}`,
        });
      } else {
        // Payment to supplier
        // Dr Accounts Payable
        journalLines.push({
          account_id: accountingSettings.ap_account_id,
          debit: amount,
          credit: 0,
          memo: `Payment ${payment.payment_no} to ${payment.party_name}`,
        });

        // Cr Cash/Bank
        journalLines.push({
          account_id: accountingSettings.cash_account_id,
          debit: 0,
          credit: amount,
          memo: `Payment ${payment.payment_no}`,
        });
      }

      // Create journal entry
      await this.journalService.createEntry({
        companyId,
        entryDate: payment.payment_date,
        description: `Payment ${payment.payment_no} - ${payment.party_name}`,
        sourceType: 'payment',
        sourceId: paymentId,
        lines: journalLines,
        userId,
      });

      // Update payment status (already posted by default, but ensure it)
      await client.query(
        `UPDATE public.payments 
         SET status = 'posted', updated_at = NOW()
         WHERE id = $1 AND company_id = $2`,
        [paymentId, companyId],
      );

      await client.query('COMMIT');

      return { success: true, message: 'Payment posted successfully' };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async previewPosting(companyId: string, sourceType: string, sourceId: string) {
    // This would return a preview of what journal entries would be created
    // For MVP, we can return a simplified preview structure
    // Full implementation would require re-running the posting logic without committing

    return {
      sourceType,
      sourceId,
      message: 'Preview functionality - to be implemented',
    };
  }
}

