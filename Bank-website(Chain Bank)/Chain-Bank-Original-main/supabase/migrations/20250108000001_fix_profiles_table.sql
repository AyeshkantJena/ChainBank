-- Fix profiles table structure for onboarding functionality
-- Migration: 20250108000001_fix_profiles_table.sql

-- First, let's ensure the profiles table has all required columns
-- Add missing columns if they don't exist

-- Add basic profile columns if they don't exist
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS full_name text,
ADD COLUMN IF NOT EXISTS email text,
ADD COLUMN IF NOT EXISTS country text,
ADD COLUMN IF NOT EXISTS user_type text,
ADD COLUMN IF NOT EXISTS date_of_birth text;

-- Add onboarding columns if they don't exist
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS public_key text,
ADD COLUMN IF NOT EXISTS wallet_address text,
ADD COLUMN IF NOT EXISTS onboarding_completed boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS onboarding_completed_at timestamp with time zone;

-- Ensure account_number is nullable for new users (will be set during onboarding)
ALTER TABLE public.profiles 
ALTER COLUMN account_number DROP NOT NULL;

-- Ensure private_key_hash is nullable for new users (will be set during onboarding)
ALTER TABLE public.profiles 
ALTER COLUMN private_key_hash DROP NOT NULL;

-- Create unique index on account_number (only for non-null values)
DROP INDEX IF EXISTS profiles_account_number_idx;
CREATE UNIQUE INDEX profiles_account_number_idx ON public.profiles(account_number) WHERE account_number IS NOT NULL;

-- Create index on wallet_address for faster lookups
CREATE INDEX IF NOT EXISTS profiles_wallet_address_idx ON public.profiles(wallet_address) WHERE wallet_address IS NOT NULL;

-- Create index on public_key for faster lookups
CREATE INDEX IF NOT EXISTS profiles_public_key_idx ON public.profiles(public_key) WHERE public_key IS NOT NULL;

-- Update RLS policies to ensure proper access
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
CREATE POLICY "Users can read own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Add insert policy for new users
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Function to handle new user creation with onboarding data
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email, email_verified, created_at)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.email_confirmed_at IS NOT NULL, false),
    COALESCE(NEW.created_at, NOW())
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to automatically create profile on user signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Add comments for documentation
COMMENT ON COLUMN public.profiles.account_number IS 'Unique 12-digit account number for the user (set during onboarding)';
COMMENT ON COLUMN public.profiles.public_key IS 'Ethereum-compatible public key for cryptographic operations (set during onboarding)';
COMMENT ON COLUMN public.profiles.wallet_address IS 'Ethereum wallet address derived from the public key (set during onboarding)';
COMMENT ON COLUMN public.profiles.private_key_hash IS 'Hashed private key for secure storage (one-way hash, set during onboarding)';
COMMENT ON COLUMN public.profiles.onboarding_completed IS 'Flag indicating if user has completed the onboarding process';
COMMENT ON COLUMN public.profiles.onboarding_completed_at IS 'Timestamp when onboarding was completed';

