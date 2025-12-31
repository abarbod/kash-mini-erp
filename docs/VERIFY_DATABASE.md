# Verify Database Setup

## Check if auth.users table exists

```bash
psql -U kashMiniERp -d kash_mini_erp -c "\d auth.users"
```

## Check table contents

```bash
psql -U kashMiniERp -d kash_mini_erp -c "SELECT COUNT(*) FROM auth.users;"
```

## Test user creation

```bash
psql -U kashMiniERp -d kash_mini_erp -c "INSERT INTO auth.users (email, encrypted_password) VALUES ('test@test.com', 'test123') RETURNING id, email;"
```

## Verify all tables exist

```bash
psql -U kashMiniERp -d kash_mini_erp -c "\dt public.*"
psql -U kashMiniERp -d kash_mini_erp -c "\dt auth.*"
```

## If table doesn't exist, run migration

```bash
cd backend
psql -U kashMiniERp -d kash_mini_erp -f migrations/001_create_auth_users.sql
```

## Database Connection in Backend

Make sure your `backend/.env` file has the correct database credentials:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=kash_mini_erp
DB_USER=kashMiniERp
DB_PASSWORD=your_password
```

