PRD — Open Source Mini ERP for Small business
Product name

MiniERP (Grocery Edition)

Vision

A clean, fast, multi-tenant web app that a smallbussines like grocery can actually run day-to-day:

Accounting (double-entry)

Sales/Invoicing (auto-posting)

Purchases (auto-posting + inventory updates)

Inventory (simple + reliable)

VAT settings (simple but correct)

Reports: Ledger, Trial Balance, VAT summary, Inventory valuation

Built with Vue 3 + Supabase (PostgreSQL). Open source. Practical defaults. No “ERP bloat”.

1) Core Concepts (Non-negotiable)
Multi-tenant model

Company has users

User belongs to one or more companies

Every record is scoped by company_id

Permissions via roles: owner, admin, accountant, sales, purchasing, viewer

Accounting model

Canonical source of truth is Journal Entries & Lines

Every business document (Invoice / Purchase / Stock adjustment) generates journal entries automatically

Posting is deterministic and auditable

No silent edits: posted docs produce reversal entries, not mutations

Inventory model (grocery-ready)

Simple stock on hand per item

Purchases increase stock; sales decrease stock

Optional: FIFO/Avg cost in v1.1; in v1 use moving average or “last purchase cost” (configurable)

VAT model

Company base currency

VAT rates table (0%, 5%, 15% etc.)

Tax applied per line item

VAT accounts configurable (VAT output, VAT input)

2) Modules & Scope (V1 “usable in real shop”)
2.1 Settings & Company Setup

Company profile

Base currency

Fiscal year

VAT configuration:

VAT registered? yes/no

Default VAT rate

VAT input account

VAT output account

Document numbering settings:

invoice prefix, purchase prefix

Inventory costing method:

moving_avg (recommended), last_cost

2.2 Users & Roles

Invite user to company

Assign roles

RLS enforced by membership

2.3 Chart of Accounts (CoA)

Default template for small grocery (ready-to-run)

Tree structure: headers vs posting accounts

“Posting only” validation

Mapping (optional): IFRS/Tax labels in JSONB

2.4 Customers & Suppliers

CRUD customers

CRUD suppliers

Basic contact info + VAT number (optional)

2.5 Products & Inventory

Items (SKU, barcode optional, name, unit)

Sales price, purchase price (optional)

VAT category / default VAT rate

Stock on hand

Reorder level (optional)

Simple stock movements log

2.6 Sales Invoicing (creates double-entry automatically)

Invoice header + lines

Status: draft → posted

Payment status: unpaid/partial/paid

Generates journal entry on posting:

Dr Accounts Receivable (or Cash if immediate)

Cr Sales Revenue

Cr VAT Output

If inventory tracked, also generates COGS:

Dr COGS

Cr Inventory

2.7 Purchases (updates inventory + creates double-entry)

Purchase bill header + lines

Status: draft → posted

On posting:

Dr Inventory (or Expense if non-stock)

Dr VAT Input

Cr Accounts Payable

Stock increases for stocked items

2.8 Payments (simple)

Receive payment from customer:

Dr Cash/Bank

Cr Accounts Receivable

Pay supplier:

Dr Accounts Payable

Cr Cash/Bank

2.9 Reporting

General Ledger (per account)

Trial Balance (period)

VAT Summary (output vs input)

Inventory On Hand + valuation (simple)

3) UX Requirements (clean + fast)
Navigation

Dashboard

Sales (Invoices, Payments)

Purchases (Bills, Payments)

Inventory (Items, Movements)

Accounting (CoA, Journal, Ledger, Trial Balance)

VAT (Settings, Summary)

Settings (Company, Users, Numbering)

Design rules

Minimal forms, inline validation

Table filters: date range, status, customer/supplier

“Post” button must show a confirmation dialog + preview of accounting impact

4) Posting Engine (the heart)

A single Posting Rules Engine that can generate journal entries from documents.

Requirements

Deterministic, idempotent (same input → same posting)

Stores a source_type/source_id link on journal entries

If document changes after posting: create a reversal entry + new posting

Accounting impact preview

Before posting, show:

Accounts affected

Debits/credits totals

VAT amounts

Inventory/COGS impact

5) PostgreSQL / Supabase Schema (Better SQL)
5.1 Tenancy & Security
companies

id uuid pk

name text not null

base_currency text not null default 'SAR'

vat_registered bool not null default true

default_vat_rate_id uuid null

inventory_cost_method text not null default 'moving_avg' (check)

created_at timestamptz not null default now()

users_companies (membership)

id uuid pk

company_id uuid not null fk

user_id uuid not null (Supabase auth.users)

role text not null (check: owner/admin/accountant/sales/purchasing/viewer)

is_active bool not null default true

unique(company_id, user_id)

Everything else must have company_id.

5.2 Accounting
accounts

id uuid pk

company_id uuid not null fk

code text not null

name text not null

category text not null (asset/liability/equity/revenue/expense)

is_posting bool not null default true

parent_id uuid null fk accounts(id)

sort_order int not null default 0

is_active bool not null default true

mapping jsonb not null default '{}'::jsonb

unique(company_id, code)

journal_entries

id uuid pk

company_id uuid not null fk

entry_no text not null

entry_date date not null

status text not null default 'draft' (draft/posted/reversed)

source_type text null (invoice/purchase/payment/adjustment)

source_id uuid null

description text null

created_by uuid null

posted_at timestamptz null

unique(company_id, entry_no)

journal_lines

id uuid pk

company_id uuid not null fk

entry_id uuid not null fk journal_entries

account_id uuid not null fk accounts

debit numeric(18,2) not null default 0

credit numeric(18,2) not null default 0

memo text null

check ((debit > 0 and credit = 0) or (credit > 0 and debit = 0) or (debit=0 and credit=0))

index(company_id, account_id)

index(entry_id)

Posting validation (Debits=Credits) can be enforced in app + optional DB trigger.

5.3 Master Data: Customers, Suppliers, VAT
customers

id uuid pk

company_id uuid not null fk

name text not null

vat_number text null

phone text null

created_at timestamptz not null default now()

suppliers

(similar fields)

vat_rates

id uuid pk

company_id uuid not null fk

name text not null (e.g., “VAT 15%”)

rate numeric(6,4) not null (0.1500)

is_default bool not null default false

company_accounting_settings

company_id uuid pk fk

ar_account_id uuid not null (Accounts Receivable)

ap_account_id uuid not null

cash_account_id uuid not null

sales_account_id uuid not null

cogs_account_id uuid not null

inventory_account_id uuid not null

vat_output_account_id uuid not null

vat_input_account_id uuid not null

(These make auto-posting easy and consistent.)

5.4 Inventory
items

id uuid pk

company_id uuid not null fk

sku text null

barcode text null

name text not null

unit text not null default 'ea'

is_stocked bool not null default true

sales_price numeric(18,2) not null default 0

purchase_price numeric(18,2) not null default 0

default_vat_rate_id uuid null fk vat_rates

reorder_level numeric(18,3) not null default 0

unique(company_id, sku) (optional)

index(company_id, barcode)

inventory_movements

id uuid pk

company_id uuid not null fk

item_id uuid not null fk items

movement_date timestamptz not null default now()

source_type text not null (purchase/invoice/adjustment)

source_id uuid not null

qty numeric(18,3) not null (positive in, negative out)

unit_cost numeric(18,4) not null default 0 (for valuation)

note text null

index(company_id, item_id, movement_date)

Stock on hand can be computed as SUM(qty). For performance, you can add a cached table later.

5.5 Sales (Invoices)
invoices

id uuid pk

company_id uuid not null fk

invoice_no text not null

customer_id uuid not null fk customers

invoice_date date not null

status text not null default 'draft' (draft/posted/void)

subtotal numeric(18,2) not null default 0

vat_total numeric(18,2) not null default 0

total numeric(18,2) not null default 0

notes text null

unique(company_id, invoice_no)

invoice_lines

id uuid pk

company_id uuid not null fk

invoice_id uuid not null fk invoices

item_id uuid null fk items

description text not null

qty numeric(18,3) not null default 1

unit_price numeric(18,2) not null default 0

vat_rate_id uuid null fk vat_rates

line_subtotal numeric(18,2) not null default 0

line_vat numeric(18,2) not null default 0

line_total numeric(18,2) not null default 0

Auto-posting on invoice posted

Journal entry:

Dr AR (or Cash)

Cr Sales

Cr VAT Output

If item is stocked:

Dr COGS (computed cost)

Cr Inventory

Inventory movement:

qty negative for each stocked item

5.6 Purchases
purchases

id uuid pk

company_id uuid not null fk

purchase_no text not null

supplier_id uuid not null fk suppliers

purchase_date date not null

status text not null default 'draft' (draft/posted/void)

subtotal, vat_total, total numeric

unique(company_id, purchase_no)

purchase_lines

id uuid pk

company_id uuid not null fk

purchase_id uuid not null fk purchases

item_id uuid null fk items

description text not null

qty numeric(18,3) not null

unit_cost numeric(18,4) not null default 0

vat_rate_id uuid null fk vat_rates

computed totals fields

Auto-posting on purchase posted

Dr Inventory (if stocked) OR Dr Expense (if non-stock/service)

Dr VAT Input

Cr AP

Inventory movement qty positive (if stocked)

5.7 Payments (simple, real-world)
payments

id uuid pk

company_id uuid not null fk

payment_no text not null

payment_date date not null

direction text not null (in/out)

party_type text not null (customer/supplier)

party_id uuid not null

amount numeric(18,2) not null

method text not null (cash/bank)

reference text null

status text not null default 'posted'

unique(company_id, payment_no)

On payment:

In: Dr Cash/Bank, Cr AR

Out: Dr AP, Cr Cash/Bank

6) Posting Rules (Concrete Examples)
Invoice posted (credit sale)

Total = 115, VAT = 15, Subtotal = 100
Entries:

Dr AR 115

Cr Sales 100

Cr VAT Output 15
If stocked:

Dr COGS (cost)

Cr Inventory (cost)

Purchase posted

Total = 230, VAT=30, Subtotal=200
Entries:

Dr Inventory/Expense 200

Dr VAT Input 30

Cr AP 230

7) What Makes This “Actually usable”
Grocery-friendly essentials

Fast item search (SKU/barcode)

Draft vs posted flows

Correct VAT totals and report

Stock updates from purchase/sale automatically

Basic cash/bank handling

Clean reports: TB + ledger

Open-source friendliness

Default demo seed with:

CoA template

VAT 15%

20 grocery items

sample purchase + invoice + TB screenshot

8) Suggested “Real Usage” MVP Cuts (to ship fast)

To ensure people actually adopt it:

One company, multiple users

Invoices, Purchases, Items

Auto posting + TB

No returns/credit notes in v1 (add in v1.1)

Simple costing (moving avg later, start with last_cost)