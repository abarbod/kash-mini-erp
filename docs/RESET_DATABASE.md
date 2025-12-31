# Reset Database Guide

## Complete Reset (All Data)

If you want to completely reset the database and start fresh:

```bash
# WARNING: This will delete ALL data!

# Connect to your database
psql -U kashMiniERp -d kash_mini_erp

# Then run:
DROP SCHEMA IF EXISTS public CASCADE;
DROP SCHEMA IF EXISTS auth CASCADE;

# Exit psql
\q
```

Then run the migrations again:

```bash
# From backend directory
psql -U kashMiniERp -d kash_mini_erp -f migrations/001_create_auth_users.sql
psql -U kashMiniERp -d kash_mini_erp -f ../db.sql
npm run seed
```

## Reset Only Auth Schema

If you only want to reset the auth schema (users):

```bash
psql -U kashMiniERp -d kash_mini_erp -f migrations/000_reset_auth.sql
psql -U kashMiniERp -d kash_mini_erp -f migrations/001_create_auth_users.sql
```

## Fix Migration Errors

The migration script now handles existing objects properly. Just run it again:

```bash
psql -U kashMiniERp -d kash_mini_erp -f migrations/001_create_auth_users.sql
```

This will drop and recreate the auth.users table if it exists.

