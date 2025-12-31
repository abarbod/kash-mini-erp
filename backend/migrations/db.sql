-- ============================================================
-- MiniERP (Grocery Edition) — Supabase PostgreSQL Migration
-- Vue.js frontend + Supabase (Postgres) backend
-- Modules: Multi-tenant, CoA, Journal, Invoicing, Purchases,
-- Inventory movements, VAT, Payments, Settings
-- ============================================================

-- 0) Extensions
create extension if not exists pgcrypto;

-- 1) Utility: updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- 2) Core Tenancy
-- ============================================================

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  base_currency text not null default 'SAR',
  vat_registered boolean not null default true,
  inventory_cost_method text not null default 'moving_avg', -- 'moving_avg' | 'last_cost'
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint companies_inventory_cost_method_chk
    check (inventory_cost_method in ('moving_avg', 'last_cost'))
);

create trigger trg_companies_updated_at
before update on public.companies
for each row execute function public.set_updated_at();

-- Membership: users belong to companies
-- Supabase auth user table is: auth.users (uuid id)
create table if not exists public.users_companies (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'viewer', -- owner/admin/accountant/sales/purchasing/viewer
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint users_companies_role_chk
    check (role in ('owner','admin','accountant','sales','purchasing','viewer')),
  constraint users_companies_unique unique (company_id, user_id)
);

create index if not exists idx_users_companies_user on public.users_companies(user_id);
create index if not exists idx_users_companies_company on public.users_companies(company_id);

create trigger trg_users_companies_updated_at
before update on public.users_companies
for each row execute function public.set_updated_at();

-- ============================================================
-- 3) VAT & Accounting Settings
-- ============================================================

create table if not exists public.vat_rates (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,                 -- e.g., "VAT 15%"
  rate numeric(6,4) not null,         -- 0.1500
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vat_rates_rate_chk check (rate >= 0 and rate <= 1)
);

create index if not exists idx_vat_rates_company on public.vat_rates(company_id);

create trigger trg_vat_rates_updated_at
before update on public.vat_rates
for each row execute function public.set_updated_at();

-- Chart of Accounts
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  code text not null,
  name text not null,
  category text not null,        -- asset/liability/equity/revenue/expense
  is_posting boolean not null default true,
  parent_id uuid null references public.accounts(id) on delete restrict,
  sort_order int not null default 0,
  is_active boolean not null default true,
  mapping jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint accounts_category_chk
    check (category in ('asset','liability','equity','revenue','expense')),
  constraint accounts_code_unique unique (company_id, code)
);

create index if not exists idx_accounts_company on public.accounts(company_id);
create index if not exists idx_accounts_parent on public.accounts(company_id, parent_id);

create trigger trg_accounts_updated_at
before update on public.accounts
for each row execute function public.set_updated_at();

-- Company accounting settings: holds default accounts used by auto-posting
create table if not exists public.company_accounting_settings (
  company_id uuid primary key references public.companies(id) on delete cascade,

  ar_account_id uuid not null references public.accounts(id),
  ap_account_id uuid not null references public.accounts(id),
  cash_account_id uuid not null references public.accounts(id),

  sales_account_id uuid not null references public.accounts(id),
  cogs_account_id uuid not null references public.accounts(id),
  inventory_account_id uuid not null references public.accounts(id),

  vat_output_account_id uuid not null references public.accounts(id),
  vat_input_account_id uuid not null references public.accounts(id),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_company_accounting_settings_updated_at
before update on public.company_accounting_settings
for each row execute function public.set_updated_at();

-- ============================================================
-- 4) Parties: Customers & Suppliers
-- ============================================================

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  vat_number text null,
  phone text null,
  email text null,
  address text null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customers_company on public.customers(company_id);

create trigger trg_customers_updated_at
before update on public.customers
for each row execute function public.set_updated_at();

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  vat_number text null,
  phone text null,
  email text null,
  address text null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_suppliers_company on public.suppliers(company_id);

create trigger trg_suppliers_updated_at
before update on public.suppliers
for each row execute function public.set_updated_at();

-- ============================================================
-- 5) Inventory
-- ============================================================

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  sku text null,
  barcode text null,
  name text not null,
  unit text not null default 'ea',
  is_stocked boolean not null default true,

  sales_price numeric(18,2) not null default 0,
  purchase_price numeric(18,2) not null default 0,

  default_vat_rate_id uuid null references public.vat_rates(id),
  reorder_level numeric(18,3) not null default 0,
  is_active boolean not null default true,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint items_prices_chk check (sales_price >= 0 and purchase_price >= 0)
);

create index if not exists idx_items_company on public.items(company_id);
create index if not exists idx_items_barcode on public.items(company_id, barcode);
create unique index if not exists uq_items_company_sku on public.items(company_id, sku) where sku is not null;

create trigger trg_items_updated_at
before update on public.items
for each row execute function public.set_updated_at();

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete restrict,
  movement_date timestamptz not null default now(),
  source_type text not null, -- purchase / invoice / adjustment / return
  source_id uuid not null,
  qty numeric(18,3) not null, -- +in, -out
  unit_cost numeric(18,4) not null default 0,
  note text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint inventory_movements_cost_chk check (unit_cost >= 0)
);

create index if not exists idx_inventory_movements_item_date
  on public.inventory_movements(company_id, item_id, movement_date desc);

create trigger trg_inventory_movements_updated_at
before update on public.inventory_movements
for each row execute function public.set_updated_at();

-- ============================================================
-- 6) Accounting Journal
-- ============================================================

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  entry_no text not null,
  entry_date date not null,
  status text not null default 'draft', -- draft/posted/reversed
  source_type text null,               -- invoice/purchase/payment/adjustment
  source_id uuid null,
  description text null,
  created_by uuid null references auth.users(id),
  posted_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint journal_entries_status_chk check (status in ('draft','posted','reversed')),
  constraint journal_entries_entryno_unique unique (company_id, entry_no)
);

create index if not exists idx_journal_entries_company_date
  on public.journal_entries(company_id, entry_date desc);

create index if not exists idx_journal_entries_source
  on public.journal_entries(company_id, source_type, source_id);

create trigger trg_journal_entries_updated_at
before update on public.journal_entries
for each row execute function public.set_updated_at();

create table if not exists public.journal_lines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  entry_id uuid not null references public.journal_entries(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete restrict,
  debit numeric(18,2) not null default 0,
  credit numeric(18,2) not null default 0,
  memo text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint journal_lines_amount_chk check (debit >= 0 and credit >= 0),
  constraint journal_lines_one_side_chk check (
    (debit > 0 and credit = 0) or
    (credit > 0 and debit = 0) or
    (debit = 0 and credit = 0)
  )
);

create index if not exists idx_journal_lines_entry on public.journal_lines(entry_id);
create index if not exists idx_journal_lines_account on public.journal_lines(company_id, account_id);

create trigger trg_journal_lines_updated_at
before update on public.journal_lines
for each row execute function public.set_updated_at();

-- Validate balance when posting journal entries (DB-level safety)
create or replace function public.validate_journal_entry_balance()
returns trigger
language plpgsql
as $$
declare
  d numeric(18,2);
  c numeric(18,2);
begin
  -- Only validate when status becomes 'posted'
  if (new.status = 'posted' and (old.status is distinct from new.status)) then
    select
      coalesce(sum(debit),0),
      coalesce(sum(credit),0)
    into d, c
    from public.journal_lines
    where entry_id = new.id;

    if d <> c then
      raise exception 'Journal entry % is not balanced. Debit=% Credit=%', new.entry_no, d, c;
    end if;

    new.posted_at = coalesce(new.posted_at, now());
  end if;

  return new;
end;
$$;

drop trigger if exists trg_validate_journal_posting on public.journal_entries;
create trigger trg_validate_journal_posting
before update on public.journal_entries
for each row execute function public.validate_journal_entry_balance();

-- ============================================================
-- 7) Sales Invoicing
-- ============================================================

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  invoice_no text not null,
  customer_id uuid not null references public.customers(id) on delete restrict,
  invoice_date date not null,
  status text not null default 'draft', -- draft/posted/void
  payment_status text not null default 'unpaid', -- unpaid/partial/paid
  subtotal numeric(18,2) not null default 0,
  vat_total numeric(18,2) not null default 0,
  total numeric(18,2) not null default 0,
  notes text null,
  posted_at timestamptz null,
  created_by uuid null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint invoices_status_chk check (status in ('draft','posted','void')),
  constraint invoices_payment_status_chk check (payment_status in ('unpaid','partial','paid')),
  constraint invoices_totals_chk check (subtotal >= 0 and vat_total >= 0 and total >= 0),
  constraint invoices_unique unique (company_id, invoice_no)
);

create index if not exists idx_invoices_company_date
  on public.invoices(company_id, invoice_date desc);

create trigger trg_invoices_updated_at
before update on public.invoices
for each row execute function public.set_updated_at();

create table if not exists public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  item_id uuid null references public.items(id) on delete restrict,
  description text not null,
  qty numeric(18,3) not null default 1,
  unit_price numeric(18,2) not null default 0,
  vat_rate_id uuid null references public.vat_rates(id) on delete set null,
  line_subtotal numeric(18,2) not null default 0,
  line_vat numeric(18,2) not null default 0,
  line_total numeric(18,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint invoice_lines_qty_chk check (qty >= 0),
  constraint invoice_lines_prices_chk check (unit_price >= 0 and line_subtotal >= 0 and line_vat >= 0 and line_total >= 0)
);

create index if not exists idx_invoice_lines_invoice on public.invoice_lines(invoice_id);

create trigger trg_invoice_lines_updated_at
before update on public.invoice_lines
for each row execute function public.set_updated_at();

-- ============================================================
-- 8) Purchases
-- ============================================================

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  purchase_no text not null,
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  purchase_date date not null,
  status text not null default 'draft', -- draft/posted/void
  payment_status text not null default 'unpaid', -- unpaid/partial/paid
  subtotal numeric(18,2) not null default 0,
  vat_total numeric(18,2) not null default 0,
  total numeric(18,2) not null default 0,
  notes text null,
  posted_at timestamptz null,
  created_by uuid null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint purchases_status_chk check (status in ('draft','posted','void')),
  constraint purchases_payment_status_chk check (payment_status in ('unpaid','partial','paid')),
  constraint purchases_totals_chk check (subtotal >= 0 and vat_total >= 0 and total >= 0),
  constraint purchases_unique unique (company_id, purchase_no)
);

create index if not exists idx_purchases_company_date
  on public.purchases(company_id, purchase_date desc);

create trigger trg_purchases_updated_at
before update on public.purchases
for each row execute function public.set_updated_at();

create table if not exists public.purchase_lines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  item_id uuid null references public.items(id) on delete restrict,
  description text not null,
  qty numeric(18,3) not null default 1,
  unit_cost numeric(18,4) not null default 0,
  vat_rate_id uuid null references public.vat_rates(id) on delete set null,
  line_subtotal numeric(18,2) not null default 0,
  line_vat numeric(18,2) not null default 0,
  line_total numeric(18,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint purchase_lines_qty_chk check (qty >= 0),
  constraint purchase_lines_cost_chk check (unit_cost >= 0 and line_subtotal >= 0 and line_vat >= 0 and line_total >= 0)
);

create index if not exists idx_purchase_lines_purchase on public.purchase_lines(purchase_id);

create trigger trg_purchase_lines_updated_at
before update on public.purchase_lines
for each row execute function public.set_updated_at();

-- ============================================================
-- 9) Payments (Customer/Supplier)
-- ============================================================

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  payment_no text not null,
  payment_date date not null,
  direction text not null,     -- in/out
  party_type text not null,    -- customer/supplier
  party_id uuid not null,
  amount numeric(18,2) not null,
  method text not null default 'cash', -- cash/bank
  reference text null,
  status text not null default 'posted', -- draft/posted/void
  notes text null,

  -- optional linking:
  invoice_id uuid null references public.invoices(id) on delete set null,
  purchase_id uuid null references public.purchases(id) on delete set null,

  created_by uuid null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint payments_direction_chk check (direction in ('in','out')),
  constraint payments_party_type_chk check (party_type in ('customer','supplier')),
  constraint payments_method_chk check (method in ('cash','bank')),
  constraint payments_status_chk check (status in ('draft','posted','void')),
  constraint payments_amount_chk check (amount > 0),
  constraint payments_unique unique (company_id, payment_no)
);

create index if not exists idx_payments_company_date
  on public.payments(company_id, payment_date desc);

create trigger trg_payments_updated_at
before update on public.payments
for each row execute function public.set_updated_at();

-- ============================================================
-- 10) Helpful Views (Reports)
-- ============================================================

-- Stock on hand view
create or replace view public.v_stock_on_hand as
select
  im.company_id,
  im.item_id,
  sum(im.qty) as qty_on_hand
from public.inventory_movements im
group by im.company_id, im.item_id;

-- Trial balance view (posted only) for all time (filter in app by date)
create or replace view public.v_trial_balance as
select
  je.company_id,
  jl.account_id,
  a.code as account_code,
  a.name as account_name,
  a.category as account_category,
  sum(jl.debit) as total_debit,
  sum(jl.credit) as total_credit,
  (sum(jl.debit) - sum(jl.credit)) as net_balance
from public.journal_entries je
join public.journal_lines jl on jl.entry_id = je.id
join public.accounts a on a.id = jl.account_id
where je.status = 'posted'
group by je.company_id, jl.account_id, a.code, a.name, a.category;

-- General ledger lines view (posted only)
create or replace view public.v_general_ledger as
select
  je.company_id,
  je.entry_date,
  je.entry_no,
  je.source_type,
  je.source_id,
  je.description,
  jl.account_id,
  a.code as account_code,
  a.name as account_name,
  jl.debit,
  jl.credit,
  jl.memo
from public.journal_entries je
join public.journal_lines jl on jl.entry_id = je.id
join public.accounts a on a.id = jl.account_id
where je.status = 'posted';

-- ============================================================
-- 11) Notes for your App Layer (Important)
-- ============================================================
-- 1) Auto-posting:
--    - When invoice status changes to 'posted':
--        Create journal entry + lines (AR/Cash, Sales, VAT Output, optionally COGS/Inventory)
--        Create inventory_movements (-qty) for stocked items
--    - When purchase status changes to 'posted':
--        Create journal entry + lines (Inventory/Expense, VAT Input, AP)
--        Create inventory_movements (+qty) for stocked items
--    - When payments are posted:
--        Create journal entry + lines (Cash/Bank vs AR/AP)
--
-- 2) Multi-tenant security:
--    Add Row Level Security (RLS) policies next (recommended).
--
-- 3) Totals:
--    Store invoice/purchase totals (subtotal/vat_total/total) computed in the app
--    OR add DB triggers later to compute from lines.
--
-- End migration
