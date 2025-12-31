# Database Setup Instructions

## Your Database Configuration

Based on your terminal commands, you're using:
- **Database**: `kash_mini_erp`
- **User**: `kashMiniERp`

## Step 1: Update Backend .env File

Make sure your `backend/.env` file has the correct database credentials:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=kash_mini_erp
DB_USER=kashMiniERp
DB_PASSWORD=your_actual_password_here
```

## Step 2: Verify auth.users Table Exists

```bash
psql -U kashMiniERp -d kash_mini_erp -c "\d auth.users"
```

Expected output should show the table structure with columns:
- id (uuid)
- email (text)
- encrypted_password (text)
- created_at (timestamptz)
- updated_at (timestamptz)

## Step 3: Run Main Database Schema

If you haven't run the main schema yet:

```bash
cd backend
psql -U kashMiniERp -d kash_mini_erp -f ../db.sql
```

## Step 4: Test User Creation

You can test if user creation works by:

1. **Via API** (when backend is running):
   ```bash
   curl -X POST http://localhost:3000/api/auth/register \
     -H "Content-Type: application/json" \
     -d '{
       "email": "test@example.com",
       "password": "password123",
       "name": "Test User",
       "companyName": "Test Company"
     }'
   ```

2. **Via Seed Script**:
   ```bash
   cd backend
   npm run seed
   ```

## Troubleshooting

### If table doesn't appear in your database client:

1. Make sure you're connected to the correct database: `kash_mini_erp`
2. Check the schema: The table is in the `auth` schema, not `public`
3. In some database clients, you may need to:
   - Select the `auth` schema
   - Or query: `SELECT * FROM auth.users`

### Verify in psql:

```bash
psql -U kashMiniERp -d kash_mini_erp

# Then in psql:
\dt auth.*
\d auth.users
SELECT * FROM auth.users;
```

The table is confirmed to exist and is working correctly!

