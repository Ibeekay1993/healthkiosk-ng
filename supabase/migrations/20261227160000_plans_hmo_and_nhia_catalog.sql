-- HealthKiosk NG: Subscriptions (Weekly / Monthly / Yearly), HMO Coverage, & Reference Tariff Catalog
-- Run once in the Supabase SQL Editor for your HealthKiosk NG project.

-- 1. Reference Medicine & Procedure Price Catalog (seeded separately from official NHIA 2025 CSV)
create table if not exists public.tariff_items (
  code text primary key,
  item_type text not null check (item_type in ('medicine', 'procedure')),
  description text not null,
  category text not null default 'General',
  unit_price numeric(12, 2) not null default 0 check (unit_price >= 0),
  co_pay_percent numeric(5, 2) not null default 10,
  source text not null default 'nhia_2025',
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create index if not exists idx_tariff_items_type_category
  on public.tariff_items (item_type, category) where is_active = true;
create index if not exists idx_tariff_items_description_lower
  on public.tariff_items (lower(description));

alter table public.tariff_items enable row level security;

drop policy if exists "Anyone reads active tariff items" on public.tariff_items;
drop policy if exists "Authorized roles read active tariff items" on public.tariff_items;
create policy "Authorized roles read active tariff items" on public.tariff_items
  for select to authenticated
  using (
    public.is_admin_user()
    or (
      is_active = true
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid()
          and p.role in ('Doctor', 'Pharmacy Partner', 'Laboratory Partner', 'Admin')
      )
    )
  );

drop policy if exists "Admins manage tariff items" on public.tariff_items;
create policy "Admins manage tariff items" on public.tariff_items
  for all to authenticated
  using (public.is_admin_user())
  with check (public.is_admin_user());

-- 2. Editable Subscription Plans (Weekly / Monthly / Yearly)
create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  billing_cycle text not null check (billing_cycle in ('weekly', 'monthly', 'yearly')),
  price_ngn numeric(12, 2) not null check (price_ngn >= 0),
  included_consultations integer not null default 1 check (included_consultations >= 0),
  includes_ai_triage boolean not null default true,
  pharmacy_discount_percent numeric(5, 2) not null default 0,
  lab_discount_percent numeric(5, 2) not null default 0,
  description text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscription_plans enable row level security;

drop policy if exists "Anyone reads active subscription plans" on public.subscription_plans;
create policy "Anyone reads active subscription plans" on public.subscription_plans
  for select to anon, authenticated
  using (is_active = true or public.is_admin_user());

drop policy if exists "Admins manage subscription plans" on public.subscription_plans;
create policy "Admins manage subscription plans" on public.subscription_plans
  for all to authenticated
  using (public.is_admin_user())
  with check (public.is_admin_user());

-- Editable starter plans (admin can update prices/limits directly in DB with zero code deploys)
insert into public.subscription_plans
  (slug, name, billing_cycle, price_ngn, included_consultations, includes_ai_triage, pharmacy_discount_percent, lab_discount_percent, description, sort_order)
values
  ('weekly-care', 'Weekly Care Pass', 'weekly', 2500.00, 1, true, 0, 0, 'Quick doctor access for acute illness and follow-up within 7 days.', 10),
  ('monthly-individual', 'Monthly Individual', 'monthly', 7500.00, 3, true, 5, 5, 'Three doctor visits each month plus discounted prescriptions and labs.', 20),
  ('monthly-family', 'Monthly Family (Up to 5)', 'monthly', 18000.00, 8, true, 10, 10, 'Shared monthly consult allowance for parents and children.', 30),
  ('yearly-individual', 'Yearly Care Plan', 'yearly', 75000.00, 36, true, 10, 10, 'Twelve months of routine consultations at two months free.', 40),
  ('yearly-family', 'Yearly Family Plan', 'yearly', 180000.00, 96, true, 15, 10, 'Year-round preventive and acute care coverage for households.', 50)
on conflict (slug) do nothing;

-- 3. User Subscriptions (tracks active plan & remaining consult credits)
create table if not exists public.user_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id uuid not null references public.subscription_plans (id) on delete restrict,
  status text not null default 'pending' check (status in ('pending', 'active', 'expired', 'cancelled')),
  payment_method text,
  payment_reference text,
  consultations_remaining integer not null default 0,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_subscriptions_user_status
  on public.user_subscriptions (user_id, status, ends_at desc);

alter table public.user_subscriptions enable row level security;

drop policy if exists "Users read own subscriptions" on public.user_subscriptions;
create policy "Users read own subscriptions" on public.user_subscriptions
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin_user());

drop policy if exists "Users request pending subscription" on public.user_subscriptions;
create policy "Users request pending subscription" on public.user_subscriptions
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending');

drop policy if exists "Admins manage subscriptions" on public.user_subscriptions;
create policy "Admins manage subscriptions" on public.user_subscriptions
  for all to authenticated
  using (public.is_admin_user())
  with check (public.is_admin_user());

-- 4. HMO & Payment Mode Columns on Consultations (idempotent)
alter table public.consultations
  add column if not exists payment_mode text not null default 'pay_per_visit',
  add column if not exists hmo_provider text,
  add column if not exists hmo_policy_number text,
  add column if not exists hmo_auth_code text,
  add column if not exists hmo_claim_status text default 'not_applicable';

create index if not exists idx_consultations_hmo_status
  on public.consultations (hmo_claim_status)
  where hmo_claim_status in ('pending_auth', 'submitted');

-- 5. Keep chat_messages insert safe for AI replies logged during triage
create index if not exists idx_consultations_patient_pending
  on public.consultations (patient_id, status, created_at desc);

-- 6. Preserve phone number from signup metadata when email confirmation completes
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text := coalesce(NEW.raw_user_meta_data->>'role', 'Patient');
  safe_role text;
  mapped_app_role public.app_role;
begin
  safe_role := case requested_role
    when 'Patient' then 'Patient'
    when 'Doctor' then 'Doctor'
    when 'Pharmacy Partner' then 'Pharmacy Partner'
    when 'Laboratory Partner' then 'Laboratory Partner'
    when 'Health Kiosk Partner' then 'Health Kiosk Partner'
    when 'Delivery Rider' then 'Delivery Rider'
    else 'Patient'
  end;

  mapped_app_role := case safe_role
    when 'Doctor' then 'doctor'::public.app_role
    when 'Pharmacy Partner' then 'vendor'::public.app_role
    when 'Laboratory Partner' then 'vendor'::public.app_role
    when 'Health Kiosk Partner' then 'kiosk_partner'::public.app_role
    when 'Delivery Rider' then 'delivery_rider'::public.app_role
    else 'patient'::public.app_role
  end;

  insert into public.profiles (id, full_name, email, phone, role, status, onboarding_completed)
  values (
    NEW.id,
    coalesce(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email,
    nullif(trim(coalesce(NEW.raw_user_meta_data->>'phone', '')), ''),
    safe_role,
    'active',
    false
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(nullif(public.profiles.full_name, ''), excluded.full_name),
        phone = coalesce(nullif(public.profiles.phone, ''), excluded.phone);

  insert into public.user_roles (user_id, role)
  values (NEW.id, mapped_app_role)
  on conflict do nothing;

  insert into public.wallets (user_id, balance)
  values (NEW.id, 0)
  on conflict (user_id) do nothing;

  return NEW;
end;
$$;
