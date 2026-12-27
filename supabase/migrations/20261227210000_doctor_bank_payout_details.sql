-- Add optional bank payout account columns to doctors table (idempotent)
-- Doctors can provide these during onboarding or update them later in Profile / Wallet.
alter table public.doctors
  add column if not exists bank_name text,
  add column if not exists bank_account_number text,
  add column if not exists bank_account_name text;
