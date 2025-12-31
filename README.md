# Kash Mini-ERP - Run your business, simply

Open source Mini ERP for small  businesses with double-entry accounting, invoicing, purchases, inventory, and VAT management.

## Tech Stack

- **Backend**: NestJS (TypeScript) + PostgreSQL
- **Frontend**: Vue.js 3 + Vite + Pinia
- **Database**: PostgreSQL

## Project Structure

```
kash/
├── backend/          # NestJS API server
├── frontend/         # Vue.js 3 application
├── db.sql           # Database schema
└── README.md        # This file
```

## Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- npm or yarn

### Backend Setup

```bash
cd backend
npm install

# Create .env file (copy from .env.example)
# Configure database connection and JWT secret

# Run database migrations
psql -U postgres -d minierp -f migrations/001_create_auth_users.sql
psql -U postgres -d minierp -f ../db.sql

# Start development server
npm run start:dev
```

### Frontend Setup

```bash
cd frontend
npm install

# Create .env file with VITE_API_URL=http://localhost:3000/api

# Start development server
npm run dev
```

## Features

- ✅ Multi-tenant architecture
- ✅ Double-entry accounting
- ✅ Sales invoicing with auto-posting
- ✅ Purchase management with inventory updates
- ✅ Inventory tracking
- ✅ VAT management
- ✅ Chart of Accounts
- ✅ Trial Balance & General Ledger reports
- ✅ Payment management

## API Endpoints

All API endpoints are prefixed with `/api`.

See `backend/README.md` for detailed API documentation.

## License

MIT

