import { Pool } from 'pg';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'minierp',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
});

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    console.log('Starting seed data...');

    // 1. Create default user and company
    const hashedPassword = await bcrypt.hash('password123', 10);
    const userResult = await client.query(
      `INSERT INTO auth.users (email, encrypted_password, created_at, updated_at)
       VALUES ('admin@trykasherp.com', $1, NOW(), NOW())
       ON CONFLICT (email) DO UPDATE SET encrypted_password = EXCLUDED.encrypted_password
       RETURNING id, email`,
      [hashedPassword],
    );
    const userId = userResult.rows[0].id;
    console.log('Created user:', userResult.rows[0].email);

    const companyResult = await client.query(
      `INSERT INTO public.companies (name, base_currency, vat_registered, inventory_cost_method, created_at, updated_at)
       VALUES ('Demo Grocery Store', 'SAR', true, 'last_cost', NOW(), NOW())
       ON CONFLICT DO NOTHING
       RETURNING id, name`,
    );
    let companyId: string;
    if (companyResult.rows.length > 0) {
      companyId = companyResult.rows[0].id;
    } else {
      const existing = await client.query('SELECT id FROM public.companies WHERE name = $1', ['Demo Grocery Store']);
      companyId = existing.rows[0].id;
    }
    console.log('Created/Found company:', companyId);

    await client.query(
      `INSERT INTO public.users_companies (user_id, company_id, role, is_active, created_at, updated_at)
       VALUES ($1, $2, 'owner', true, NOW(), NOW())
       ON CONFLICT (company_id, user_id) DO UPDATE SET role = 'owner', is_active = true`,
      [userId, companyId],
    );

    // 2. Create default VAT rate (15%)
    const vatResult = await client.query(
      `INSERT INTO public.vat_rates (company_id, name, rate, is_default, created_at, updated_at)
       VALUES ($1, 'VAT 15%', 0.15, true, NOW(), NOW())
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [companyId],
    );
    let vatRateId: string;
    if (vatResult.rows.length > 0) {
      vatRateId = vatResult.rows[0].id;
    } else {
      const existing = await client.query('SELECT id FROM public.vat_rates WHERE company_id = $1 AND is_default = true', [companyId]);
      vatRateId = existing.rows[0].id;
    }
    console.log('Created VAT rate 15%');

    // 3. Create Chart of Accounts template (grocery store)
    const accounts = [
      { code: '1000', name: 'Assets', category: 'asset', is_posting: false, parent_id: null },
      { code: '1100', name: 'Current Assets', category: 'asset', is_posting: false, parent_id: null },
      { code: '1110', name: 'Cash', category: 'asset', is_posting: true, parent_id: null },
      { code: '1120', name: 'Bank', category: 'asset', is_posting: true, parent_id: null },
      { code: '1200', name: 'Accounts Receivable', category: 'asset', is_posting: true, parent_id: null },
      { code: '1300', name: 'Inventory', category: 'asset', is_posting: true, parent_id: null },
      { code: '2000', name: 'Liabilities', category: 'liability', is_posting: false, parent_id: null },
      { code: '2100', name: 'Current Liabilities', category: 'liability', is_posting: false, parent_id: null },
      { code: '2110', name: 'Accounts Payable', category: 'liability', is_posting: true, parent_id: null },
      { code: '2200', name: 'VAT Payable', category: 'liability', is_posting: true, parent_id: null },
      { code: '3000', name: 'Equity', category: 'equity', is_posting: false, parent_id: null },
      { code: '3100', name: 'Retained Earnings', category: 'equity', is_posting: true, parent_id: null },
      { code: '4000', name: 'Revenue', category: 'revenue', is_posting: false, parent_id: null },
      { code: '4100', name: 'Sales Revenue', category: 'revenue', is_posting: true, parent_id: null },
      { code: '5000', name: 'Expenses', category: 'expense', is_posting: false, parent_id: null },
      { code: '5100', name: 'Cost of Goods Sold', category: 'expense', is_posting: true, parent_id: null },
      { code: '2201', name: 'VAT Input', category: 'asset', is_posting: true, parent_id: null },
    ];

    const accountMap = new Map<string, string>();

    for (const account of accounts) {
      const result = await client.query(
        `INSERT INTO public.accounts (company_id, code, name, category, is_posting, parent_id, sort_order, is_active, mapping, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, 0, true, '{}', NOW(), NOW())
         ON CONFLICT (company_id, code) DO UPDATE SET name = EXCLUDED.name
         RETURNING id, code`,
        [companyId, account.code, account.name, account.category, account.is_posting, null],
      );
      accountMap.set(account.code, result.rows[0].id);
    }
    console.log('Created Chart of Accounts');

    // 4. Set up accounting settings
    await client.query(
      `INSERT INTO public.company_accounting_settings (
        company_id, ar_account_id, ap_account_id, cash_account_id,
        sales_account_id, cogs_account_id, inventory_account_id,
        vat_output_account_id, vat_input_account_id, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
      ON CONFLICT (company_id) DO UPDATE SET
        ar_account_id = EXCLUDED.ar_account_id,
        ap_account_id = EXCLUDED.ap_account_id,
        cash_account_id = EXCLUDED.cash_account_id,
        sales_account_id = EXCLUDED.sales_account_id,
        cogs_account_id = EXCLUDED.cogs_account_id,
        inventory_account_id = EXCLUDED.inventory_account_id,
        vat_output_account_id = EXCLUDED.vat_output_account_id,
        vat_input_account_id = EXCLUDED.vat_input_account_id`,
      [
        companyId,
        accountMap.get('1200'), // AR
        accountMap.get('2110'), // AP
        accountMap.get('1110'), // Cash
        accountMap.get('4100'), // Sales
        accountMap.get('5100'), // COGS
        accountMap.get('1300'), // Inventory
        accountMap.get('2200'), // VAT Output
        accountMap.get('2201'), // VAT Input
      ],
    );
    console.log('Configured accounting settings');

    // 5. Create sample customer and supplier
    const customerResult = await client.query(
      `INSERT INTO public.customers (company_id, name, email, phone, is_active, created_at, updated_at)
       VALUES ($1, 'Walk-in Customer', 'customer@example.com', '+966501234567', true, NOW(), NOW())
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [companyId],
    );
    const customerId = customerResult.rows.length > 0 ? customerResult.rows[0].id : (await client.query('SELECT id FROM public.customers WHERE company_id = $1 LIMIT 1', [companyId])).rows[0].id;

    const supplierResult = await client.query(
      `INSERT INTO public.suppliers (company_id, name, email, phone, is_active, created_at, updated_at)
       VALUES ($1, 'Main Supplier', 'supplier@example.com', '+966507654321', true, NOW(), NOW())
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [companyId],
    );
    const supplierId = supplierResult.rows.length > 0 ? supplierResult.rows[0].id : (await client.query('SELECT id FROM public.suppliers WHERE company_id = $1 LIMIT 1', [companyId])).rows[0].id;
    console.log('Created customer and supplier');

    // 6. Create 20 sample grocery items
    const groceryItems = [
      { name: 'Rice 1kg', sku: 'GR001', sales_price: 15.00, purchase_price: 10.00, unit: 'bag' },
      { name: 'Sugar 1kg', sku: 'GR002', sales_price: 8.00, purchase_price: 5.00, unit: 'bag' },
      { name: 'Cooking Oil 1L', sku: 'GR003', sales_price: 25.00, purchase_price: 18.00, unit: 'bottle' },
      { name: 'Milk 1L', sku: 'GR004', sales_price: 12.00, purchase_price: 8.00, unit: 'carton' },
      { name: 'Bread', sku: 'GR005', sales_price: 5.00, purchase_price: 3.00, unit: 'loaf' },
      { name: 'Eggs (Dozen)', sku: 'GR006', sales_price: 20.00, purchase_price: 15.00, unit: 'dozen' },
      { name: 'Chicken 1kg', sku: 'GR007', sales_price: 35.00, purchase_price: 28.00, unit: 'kg' },
      { name: 'Tomatoes 1kg', sku: 'GR008', sales_price: 10.00, purchase_price: 7.00, unit: 'kg' },
      { name: 'Onions 1kg', sku: 'GR009', sales_price: 8.00, purchase_price: 5.00, unit: 'kg' },
      { name: 'Potatoes 1kg', sku: 'GR010', sales_price: 7.00, purchase_price: 5.00, unit: 'kg' },
      { name: 'Bananas 1kg', sku: 'GR011', sales_price: 12.00, purchase_price: 9.00, unit: 'kg' },
      { name: 'Apples 1kg', sku: 'GR012', sales_price: 18.00, purchase_price: 14.00, unit: 'kg' },
      { name: 'Orange Juice 1L', sku: 'GR013', sales_price: 15.00, purchase_price: 11.00, unit: 'bottle' },
      { name: 'Pasta 500g', sku: 'GR014', sales_price: 6.00, purchase_price: 4.00, unit: 'pack' },
      { name: 'Canned Beans', sku: 'GR015', sales_price: 8.00, purchase_price: 5.00, unit: 'can' },
      { name: 'Tuna Can', sku: 'GR016', sales_price: 10.00, purchase_price: 7.00, unit: 'can' },
      { name: 'Cheese 250g', sku: 'GR017', sales_price: 18.00, purchase_price: 13.00, unit: 'pack' },
      { name: 'Yogurt 500g', sku: 'GR018', sales_price: 10.00, purchase_price: 7.00, unit: 'cup' },
      { name: 'Butter 250g', sku: 'GR019', sales_price: 22.00, purchase_price: 16.00, unit: 'pack' },
      { name: 'Honey 500g', sku: 'GR020', sales_price: 45.00, purchase_price: 35.00, unit: 'jar' },
    ];

    const itemIds: string[] = [];
    for (const item of groceryItems) {
      const result = await client.query(
        `INSERT INTO public.items (
          company_id, sku, name, unit, is_stocked, sales_price, purchase_price,
          default_vat_rate_id, reorder_level, is_active, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, true, $5, $6, $7, 10, true, NOW(), NOW())
        ON CONFLICT DO NOTHING
        RETURNING id`,
        [companyId, item.sku, item.name, item.unit, item.sales_price, item.purchase_price, vatRateId],
      );
      if (result.rows.length > 0) {
        itemIds.push(result.rows[0].id);
      }
    }
    console.log(`Created ${itemIds.length} grocery items`);

    await client.query('COMMIT');
    console.log('✅ Seed data completed successfully!');
    console.log('\nLogin credentials:');
    console.log('Email: admin@trykasherp.com');
    console.log('Password: password123');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error seeding data:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch(console.error);

