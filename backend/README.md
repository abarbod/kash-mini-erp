# MiniERP Backend

NestJS backend API for Kash MiniERP 

## Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+

## Setup

1. Install dependencies:
```bash
npm install
```

2. Set up PostgreSQL database:
   - Create a database named `minierp` (or configure in .env)
   - Run the migrations in order:
     ```bash
     psql -U postgres -d minierp -f migrations/001_create_auth_users.sql
     psql -U postgres -d minierp -f ../db.sql
     ```

3. Create `.env` file (copy from `.env.example`):
```bash
DB_HOST=localhost
DB_PORT=5432
DB_NAME=minierp
DB_USER=postgres
DB_PASSWORD=postgres
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRES_IN=7d
PORT=3000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
```

4. Run the application:
```bash
# Development
npm run start:dev

# Production
npm run build
npm run start:prod
```

## Database Setup

The database schema is defined in `../db.sql`. Before running it, you need to:

1. Create the `auth.users` table by running `migrations/001_create_auth_users.sql`
2. Then run the main schema: `../db.sql`

## API Endpoints

The API is prefixed with `/api`.

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user (requires auth)

## Project Structure

- `src/` - Source code
  - `auth/` - Authentication module
  - `common/` - Shared utilities (guards, decorators, services)
  - `database/` - Database configuration
  - `[module]/` - Feature modules (companies, accounts, invoices, etc.)

