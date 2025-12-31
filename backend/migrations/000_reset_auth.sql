-- Reset Auth Schema - Use this to completely reset the auth schema
-- WARNING: This will delete all users and related data!

-- Drop everything in auth schema
DROP SCHEMA IF EXISTS auth CASCADE;

-- Recreate schema
CREATE SCHEMA auth;

