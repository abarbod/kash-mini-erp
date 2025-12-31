-- Create auth schema if it doesn't exist
CREATE SCHEMA IF NOT EXISTS auth;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS trg_users_updated_at ON auth.users;

-- Drop existing function if it exists
DROP FUNCTION IF EXISTS auth.set_updated_at();

-- Drop existing table if it exists (to start fresh)
DROP TABLE IF EXISTS auth.users CASCADE;

-- Create auth.users table (simplified version for standalone PostgreSQL)
-- Note: In production with Supabase, this table would be managed by Supabase Auth
CREATE TABLE auth.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  encrypted_password text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_users_email ON auth.users(email);

-- Create function for updated_at trigger
CREATE FUNCTION auth.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Create trigger
CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON auth.users
FOR EACH ROW EXECUTE FUNCTION auth.set_updated_at();

