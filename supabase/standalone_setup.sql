-- HealthKiosk NG - Complete Standalone Supabase Setup Script
-- Run once in the Supabase SQL Editor for a fresh HealthKiosk NG project.
-- Safe to re-run (idempotent where supported).

create extension if not exists pgcrypto;

-- 1. Application Role Enum
do $$
begin
  create type public.app_role as enum (
    'admin',
    'doctor',
    'kiosk_partner',
    'patient',
    'vendor',
    'delivery_rider'
  );
exception
  when duplicate_object then null;
end $$;

-- 2. Core Identity & Partner Tables
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  role text default 'Patient',
  phone text,
  avatar_url text,
  business_name text,
  address text,
  location text,
  state text,
  lga text,
  date_of_birth date,
  gender text,
  medical_history text,
  status text not null default 'active',
  onboarding_completed boolean not null default false,
  verification_documents jsonb not null default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz default now(),
  unique (user_id, role)
);

create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  full_name text not null,
  phone text,
  gender text,
  age integer,
  date_of_birth date,
  blood_group text,
  genotype text,
  height_cm numeric,
  weight_kg numeric,
  allergies text,
  chronic_conditions text,
  medical_history text,
  condition text,
  address text,
  location text,
  emergency_contact_name text,
  emergency_contact_phone text,
  insurance_provider text,
  insurance_policy_number text,
  last_visit timestamptz,
  status text default 'active',
  created_at timestamptz default now()
);

create table if not exists public.doctors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  full_name text not null,
  specialization text,
  license_number text,
  years_of_experience integer,
  phone text,
  status text default 'available',
  verified boolean not null default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  pharmacy_name text not null,
  owner_name text not null,
  location text not null,
  phone text,
  latitude double precision,
  longitude double precision,
  status text default 'active',
  verified boolean not null default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.kiosk_partners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  business_name text not null,
  owner_name text not null,
  location text not null,
  phone text,
  verified boolean not null default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.delivery_riders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  full_name text not null,
  phone text,
  vehicle_type text,
  status text default 'available',
  verified boolean not null default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 3. Clinical Encounters, Prescriptions, Labs & Fulfillment Tables
create table if not exists public.consultations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references public.patients (id) on delete set null,
  doctor_id uuid references public.doctors (id) on delete set null,
  symptoms text,
  severity text,
  diagnosis text,
  prescription text,
  status text default 'waiting',
  ai_handoff_reason text,
  ai_triage_result jsonb,
  chat_transcript jsonb,
  self_reported_info jsonb,
  consultation_fee numeric default 2500,
  payment_method text default 'monnify_transfer',
  payment_status text default 'held',
  doctor_completed_at timestamptz,
  patient_confirmed_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  consultation_id uuid references public.consultations (id) on delete cascade,
  sender_id uuid,
  sender_type text,
  message text not null,
  created_at timestamptz default now()
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references public.patients (id) on delete cascade,
  doctor_id uuid references public.doctors (id) on delete set null,
  doctor_name text,
  appointment_date text not null,
  appointment_time text not null,
  notes text,
  status text default 'scheduled',
  created_at timestamptz default now()
);

create table if not exists public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  consultation_id uuid references public.consultations (id) on delete set null,
  patient_id uuid references public.patients (id) on delete cascade,
  doctor_id uuid references public.doctors (id) on delete set null,
  vendor_id uuid references public.vendors (id) on delete set null,
  selected_vendor_id uuid,
  medication_list jsonb not null default '[]'::jsonb,
  notes text,
  route_notes text,
  routing_mode text default 'patient_selected',
  fulfillment_mode text default 'either',
  fulfillment_status text default 'draft',
  reviewed_by_patient boolean default false,
  status text default 'pending',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references public.patients (id) on delete cascade,
  prescription_id uuid references public.prescriptions (id) on delete set null,
  vendor_id uuid references public.vendors (id) on delete set null,
  delivery_rider_id uuid references public.delivery_riders (id) on delete set null,
  delivery_address text,
  delivery_fee numeric default 800,
  total_amount numeric,
  delivery_type text default 'delivery',
  dispatch_mode text default 'nearest_available',
  fulfillment_mode text default 'delivery',
  pickup_type text default 'delivery',
  routing_mode text default 'patient_selected',
  patient_paid boolean default false,
  pharmacy_confirmed boolean default false,
  status text default 'pending',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.lab_requests (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients (id) on delete cascade,
  doctor_id uuid references public.doctors (id) on delete set null,
  consultation_id uuid references public.consultations (id) on delete set null,
  vendor_id uuid references public.vendors (id) on delete set null,
  test_items jsonb not null default '[]'::jsonb,
  notes text,
  routing_mode text not null default 'patient_selected',
  fulfillment_mode text not null default 'either',
  status text not null default 'draft',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.vitals (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references public.patients (id) on delete cascade,
  recorded_by uuid,
  blood_pressure text,
  temperature numeric,
  spo2 integer,
  created_at timestamptz default now()
);

-- 4. Financial, Notification & Audit Tables
create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  balance numeric not null default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount numeric not null,
  type text not null default 'payout',
  source text,
  status text not null default 'available',
  created_at timestamptz default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null,
  title text not null,
  message text not null,
  data jsonb,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 5. Indexes
create index if not exists idx_patients_user on public.patients (user_id);
create index if not exists idx_doctors_user on public.doctors (user_id);
create index if not exists idx_vendors_user on public.vendors (user_id);
create index if not exists idx_consultations_patient on public.consultations (patient_id);
create index if not exists idx_consultations_doctor on public.consultations (doctor_id);
create index if not exists idx_consultations_status on public.consultations (status);
create index if not exists idx_orders_vendor on public.orders (vendor_id);
create index if not exists idx_orders_rider on public.orders (delivery_rider_id);
create index if not exists idx_orders_status on public.orders (status);
create index if not exists idx_lab_requests_patient on public.lab_requests (patient_id);
create index if not exists idx_lab_requests_vendor on public.lab_requests (vendor_id);
create index if not exists idx_lab_requests_status on public.lab_requests (status);
create index if not exists idx_vitals_patient on public.vitals (patient_id);
create index if not exists idx_notifications_user on public.notifications (user_id);
create index if not exists idx_profiles_role_status_created on public.profiles (role, status, onboarding_completed, created_at desc);
create index if not exists idx_profiles_created_desc on public.profiles (created_at desc);
create index if not exists idx_doctors_verified_status_spec on public.doctors (verified, status, specialization);
create index if not exists idx_vendors_verified_status_name on public.vendors (verified, status, pharmacy_name);
create index if not exists idx_kiosk_partners_verified_name on public.kiosk_partners (verified, business_name);
create index if not exists idx_consultations_status_created on public.consultations (status, created_at asc);
create index if not exists idx_consultations_doctor_status_created on public.consultations (doctor_id, status, created_at desc);
create index if not exists idx_chat_messages_consultation_created on public.chat_messages (consultation_id, created_at asc);
create index if not exists idx_appointments_patient_date on public.appointments (patient_id, appointment_date);
create index if not exists idx_appointments_doctor_date on public.appointments (doctor_id, appointment_date);
create index if not exists idx_prescriptions_patient_created on public.prescriptions (patient_id, created_at desc);
create index if not exists idx_prescriptions_doctor_created on public.prescriptions (doctor_id, created_at desc);
create index if not exists idx_prescriptions_selected_vendor_created on public.prescriptions (selected_vendor_id, created_at desc);
create index if not exists idx_orders_vendor_status_created on public.orders (vendor_id, status, created_at desc);
create index if not exists idx_orders_patient_created on public.orders (patient_id, created_at desc);
create index if not exists idx_lab_requests_vendor_status_created on public.lab_requests (vendor_id, status, created_at desc);
create index if not exists idx_vitals_recorded_by_created on public.vitals (recorded_by, created_at desc);
create index if not exists idx_transactions_user_created on public.transactions (user_id, created_at desc);
create index if not exists idx_transactions_created_desc on public.transactions (created_at desc);

-- 6. Authoritative Role Helpers & Triggers
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = _user_id
      and ur.role = _role
  );
$$;

create or replace function public.get_user_role(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select p.role
  from public.profiles p
  where p.id = p_user_id
  limit 1;
$$;

create or replace function public.is_admin_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = auth.uid()
      and ur.role = 'admin'::public.app_role
  )
  or exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and lower(coalesce(p.role, '')) = 'admin'
  );
$$;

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

  insert into public.profiles (id, full_name, email, role, status, onboarding_completed)
  values (
    NEW.id,
    coalesce(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email,
    safe_role,
    'active',
    false
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(nullif(public.profiles.full_name, ''), excluded.full_name);

  insert into public.user_roles (user_id, role)
  values (NEW.id, mapped_app_role)
  on conflict do nothing;

  insert into public.wallets (user_id, balance)
  values (NEW.id, 0)
  on conflict (user_id) do nothing;

  return NEW;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.protect_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'service_role' or public.is_admin_user()
     or (auth.uid() is null and current_user in ('postgres', 'supabase_admin')) then
    return NEW;
  end if;

  if TG_OP = 'INSERT' then
    if lower(coalesce(NEW.role, 'patient')) = 'admin' then
      NEW.role := 'Patient';
    end if;
    NEW.status := 'active';
    return NEW;
  end if;

  if TG_OP = 'UPDATE' then
    if NEW.role is distinct from OLD.role then
      if lower(coalesce(NEW.role, '')) = 'admin' or coalesce(OLD.onboarding_completed, false) = true then
        raise exception 'Forbidden: only administrators can change assigned role';
      end if;
      if NEW.role not in ('Patient', 'Doctor', 'Pharmacy Partner', 'Laboratory Partner', 'Health Kiosk Partner', 'Delivery Rider') then
        raise exception 'Forbidden: invalid self-assigned role';
      end if;
    end if;

    if NEW.status is distinct from OLD.status then
      if coalesce(OLD.onboarding_completed, false) = false
         and coalesce(NEW.onboarding_completed, false) = true
         and NEW.status in ('pending', 'approved') then
        null;
      else
        raise exception 'Forbidden: only administrators can change account status';
      end if;
    end if;
  end if;

  return NEW;
end;
$$;

drop trigger if exists trg_protect_profile_privileged_fields on public.profiles;
create trigger trg_protect_profile_privileged_fields
  before insert or update on public.profiles
  for each row execute function public.protect_profile_privileged_fields();

create or replace function public.protect_partner_verification_flag()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'service_role' or public.is_admin_user()
     or (auth.uid() is null and current_user in ('postgres', 'supabase_admin')) then
    return NEW;
  end if;

  if TG_OP = 'INSERT' then
    NEW.verified := false;
    return NEW;
  end if;

  if TG_OP = 'UPDATE' and NEW.verified is distinct from OLD.verified then
    raise exception 'Forbidden: only administrators can modify verification status';
  end if;

  return NEW;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['doctors', 'vendors', 'delivery_riders', 'kiosk_partners'] loop
    execute format('drop trigger if exists trg_protect_partner_verification on public.%I', t);
    execute format(
      'create trigger trg_protect_partner_verification before insert or update on public.%I for each row execute function public.protect_partner_verification_flag()',
      t
    );
  end loop;
end $$;

-- 7. Escrow & Clinical RPC Functions
create or replace function public.update_wallet(user_id_arg uuid, amount_arg numeric)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.wallets (user_id, balance)
  values (user_id_arg, amount_arg)
  on conflict (user_id)
  do update set
    balance = public.wallets.balance + amount_arg,
    updated_at = now();
end;
$$;

revoke all on function public.update_wallet(uuid, numeric) from public;
revoke all on function public.update_wallet(uuid, numeric) from anon;
revoke all on function public.update_wallet(uuid, numeric) from authenticated;

create or replace function public.assign_doctor_by_specialty(
  consultation_id uuid,
  required_specialty text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_doc record;
begin
  select id, user_id
  into v_doc
  from public.doctors
  where verified = true
    and status = 'available'
    and lower(coalesce(specialization, '')) like '%' || lower(coalesce(required_specialty, '')) || '%'
  order by created_at asc
  limit 1;

  if v_doc.id is null then
    select id, user_id
    into v_doc
    from public.doctors
    where verified = true
      and status = 'available'
    order by created_at asc
    limit 1;
  end if;

  if v_doc.id is null then
    return null;
  end if;

  update public.consultations
  set
    doctor_id = v_doc.id,
    status = 'in_progress',
    updated_at = now()
  where id = consultation_id
    and doctor_id is null;

  return v_doc.user_id::text;
end;
$$;

create or replace function public.claim_consultation(consultation_id_arg uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_doctor_id uuid;
begin
  select d.id
  into v_doctor_id
  from public.doctors d
  where d.user_id = auth.uid()
    and d.verified = true
  limit 1;

  if v_doctor_id is null then
    raise exception 'Verified physician credential required';
  end if;

  update public.consultations
  set
    doctor_id = v_doctor_id,
    status = 'in_progress',
    updated_at = now()
  where id = consultation_id_arg
    and doctor_id is null
    and status in ('waiting', 'pending');

  if not found then
    raise exception 'Consultation already claimed or unavailable';
  end if;
end;
$$;

create or replace function public.complete_consultation(consultation_id_arg uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.consultations c
  set
    status = 'awaiting_patient_confirmation',
    payment_status = 'held',
    doctor_completed_at = now(),
    updated_at = now()
  where c.id = consultation_id_arg
    and exists (
      select 1
      from public.doctors d
      where d.id = c.doctor_id
        and d.user_id = auth.uid()
    );

  if not found then
    raise exception 'Consultation not found or unauthorized';
  end if;
end;
$$;

create or replace function public.release_consultation_payment(
  consultation_id_arg uuid,
  payment_method_arg text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_fee numeric := 2500;
  v_doctor_user_id uuid;
  v_payment_status text;
  v_current_method text;
begin
  select
    c.payment_status,
    coalesce(c.consultation_fee, 2500),
    coalesce(c.payment_method, 'monnify_transfer'),
    d.user_id
  into
    v_payment_status,
    v_fee,
    v_current_method,
    v_doctor_user_id
  from public.consultations c
  left join public.doctors d on d.id = c.doctor_id
  where c.id = consultation_id_arg
    and exists (
      select 1
      from public.patients p
      where p.id = c.patient_id
        and p.user_id = auth.uid()
    )
  for update;

  if not found then
    raise exception 'Consultation not found or unauthorized';
  end if;

  if v_payment_status = 'released' then
    return;
  end if;

  if v_payment_status not in ('held', 'awaiting_patient_confirmation') then
    raise exception 'Consultation is not ready for release';
  end if;

  update public.consultations
  set
    status = 'completed',
    payment_status = 'released',
    payment_method = coalesce(payment_method_arg, v_current_method),
    patient_confirmed_at = now(),
    updated_at = now()
  where id = consultation_id_arg;

  if v_doctor_user_id is not null then
    perform public.update_wallet(v_doctor_user_id, v_fee);

    insert into public.transactions (user_id, amount, type, source, status)
    values (
      v_doctor_user_id,
      v_fee,
      'payout',
      'Telehealth consultation release',
      'available'
    );
  end if;
end;
$$;

create or replace function public.dispense_prescription_order(order_id_arg uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order record;
  v_vendor_user_id uuid;
  v_next_status text;
  v_payout numeric;
begin
  select v.id, v.user_id
  into v_order
  from public.vendors v
  where v.user_id = auth.uid()
    and v.verified = true
  limit 1;

  if v_order.id is null then
    raise exception 'Verified pharmacy account required';
  end if;
  v_vendor_user_id := v_order.user_id;

  select id, vendor_id, status, delivery_type, total_amount
  into v_order
  from public.orders
  where id = order_id_arg
    and vendor_id = v_order.id
  for update;

  if not found then
    raise exception 'Order not found for your pharmacy';
  end if;

  if v_order.status not in ('pending', 'paid') then
    raise exception 'Order has already been dispensed';
  end if;

  v_next_status := case when v_order.delivery_type = 'pickup' then 'ready_for_pickup' else 'ready_for_delivery' end;
  v_payout := greatest(coalesce(v_order.total_amount, 500), 0);

  update public.orders
  set
    status = v_next_status,
    pharmacy_confirmed = true,
    updated_at = now()
  where id = order_id_arg;

  if v_payout > 0 then
    perform public.update_wallet(v_vendor_user_id, v_payout);
    insert into public.transactions (user_id, amount, type, source, status)
    values (v_vendor_user_id, v_payout, 'payout', 'Pharmacy prescription dispensing', 'available');
  end if;
end;
$$;

create or replace function public.accept_delivery_order(order_id_arg uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rider_id uuid;
begin
  select id
  into v_rider_id
  from public.delivery_riders
  where user_id = auth.uid()
    and verified = true
  limit 1;

  if v_rider_id is null then
    raise exception 'Verified delivery rider account required';
  end if;

  update public.orders
  set
    delivery_rider_id = v_rider_id,
    status = 'in_transit',
    updated_at = now()
  where id = order_id_arg
    and delivery_rider_id is null
    and status = 'ready_for_delivery';

  if not found then
    raise exception 'Delivery order already assigned or unavailable';
  end if;
end;
$$;

create or replace function public.complete_delivery_order(order_id_arg uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rider_id uuid;
  v_order record;
  v_fee numeric;
begin
  select id
  into v_rider_id
  from public.delivery_riders
  where user_id = auth.uid()
  limit 1;

  if v_rider_id is null then
    raise exception 'Delivery rider profile not found';
  end if;

  select id, status, delivery_fee
  into v_order
  from public.orders
  where id = order_id_arg
    and delivery_rider_id = v_rider_id
  for update;

  if not found then
    raise exception 'Order not assigned to your rider account';
  end if;

  if v_order.status <> 'in_transit' then
    raise exception 'Order is not currently in transit';
  end if;

  v_fee := greatest(coalesce(v_order.delivery_fee, 800), 0);

  update public.orders
  set
    status = 'delivered',
    updated_at = now()
  where id = order_id_arg;

  if v_fee > 0 then
    perform public.update_wallet(auth.uid(), v_fee);
    insert into public.transactions (user_id, amount, type, source, status)
    values (auth.uid(), v_fee, 'payout', 'Dispatch trip completion', 'available');
  end if;
end;
$$;

create or replace function public.request_wallet_withdrawal(
  amount_arg numeric,
  destination_arg text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance numeric;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if amount_arg is null or amount_arg <= 0 then
    raise exception 'Withdrawal amount must be greater than zero';
  end if;

  select balance
  into v_balance
  from public.wallets
  where user_id = auth.uid()
  for update;

  if v_balance is null or v_balance < amount_arg then
    raise exception 'Insufficient wallet balance';
  end if;

  update public.wallets
  set
    balance = balance - amount_arg,
    updated_at = now()
  where user_id = auth.uid();

  insert into public.transactions (user_id, amount, type, source, status)
  values (
    auth.uid(),
    -amount_arg,
    'withdrawal',
    coalesce(nullif(trim(destination_arg), ''), 'Bank Settlement'),
    'pending'
  );
end;
$$;

grant execute on function public.claim_consultation(uuid) to authenticated;
grant execute on function public.complete_consultation(uuid) to authenticated;
grant execute on function public.release_consultation_payment(uuid, text) to authenticated;
grant execute on function public.dispense_prescription_order(uuid) to authenticated;
grant execute on function public.accept_delivery_order(uuid) to authenticated;
grant execute on function public.complete_delivery_order(uuid) to authenticated;
grant execute on function public.request_wallet_withdrawal(numeric, text) to authenticated;
grant execute on function public.assign_doctor_by_specialty(uuid, text) to authenticated;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;
grant execute on function public.get_user_role(uuid) to authenticated;
grant execute on function public.is_admin_user() to authenticated;

-- 8. Row Level Security Enablement & Policies
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.patients enable row level security;
alter table public.doctors enable row level security;
alter table public.vendors enable row level security;
alter table public.kiosk_partners enable row level security;
alter table public.delivery_riders enable row level security;
alter table public.consultations enable row level security;
alter table public.chat_messages enable row level security;
alter table public.appointments enable row level security;
alter table public.prescriptions enable row level security;
alter table public.orders enable row level security;
alter table public.lab_requests enable row level security;
alter table public.vitals enable row level security;
alter table public.wallets enable row level security;
alter table public.transactions enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles
drop policy if exists "Users read own profile or admin" on public.profiles;
create policy "Users read own profile or admin" on public.profiles
  for select to authenticated
  using (auth.uid() = id or public.is_admin_user());

drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile" on public.profiles
  for insert to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users update own profile or admin" on public.profiles;
create policy "Users update own profile or admin" on public.profiles
  for update to authenticated
  using (auth.uid() = id or public.is_admin_user())
  with check (auth.uid() = id or public.is_admin_user());

-- User Roles
drop policy if exists "Users read own role or admin" on public.user_roles;
create policy "Users read own role or admin" on public.user_roles
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin_user());

drop policy if exists "Admin manage roles" on public.user_roles;
create policy "Admin manage roles" on public.user_roles
  for all to authenticated
  using (public.is_admin_user())
  with check (public.is_admin_user());

-- Patients
drop policy if exists "Patients read own or clinical staff" on public.patients;
create policy "Patients read own or clinical staff" on public.patients
  for select to authenticated
  using (
    auth.uid() = user_id
    or public.is_admin_user()
    or public.has_role(auth.uid(), 'doctor'::public.app_role)
    or public.has_role(auth.uid(), 'kiosk_partner'::public.app_role)
    or public.has_role(auth.uid(), 'vendor'::public.app_role)
    or public.has_role(auth.uid(), 'delivery_rider'::public.app_role)
  );

drop policy if exists "Patients insert own" on public.patients;
create policy "Patients insert own" on public.patients
  for insert to authenticated
  with check (auth.uid() = user_id or public.is_admin_user());

drop policy if exists "Patients update own or admin" on public.patients;
create policy "Patients update own or admin" on public.patients
  for update to authenticated
  using (auth.uid() = user_id or public.is_admin_user())
  with check (auth.uid() = user_id or public.is_admin_user());

-- Public/Directory-Readable Partner Registries (protected against self-verification via trigger)
drop policy if exists "Anyone can view doctors" on public.doctors;
create policy "Anyone can view doctors" on public.doctors
  for select using (true);
drop policy if exists "Doctor insert own" on public.doctors;
create policy "Doctor insert own" on public.doctors
  for insert to authenticated
  with check (auth.uid() = user_id or public.is_admin_user());
drop policy if exists "Doctor update own or admin" on public.doctors;
create policy "Doctor update own or admin" on public.doctors
  for update to authenticated
  using (auth.uid() = user_id or public.is_admin_user())
  with check (auth.uid() = user_id or public.is_admin_user());

drop policy if exists "Anyone can view vendors" on public.vendors;
create policy "Anyone can view vendors" on public.vendors
  for select using (true);
drop policy if exists "Vendor insert own" on public.vendors;
create policy "Vendor insert own" on public.vendors
  for insert to authenticated
  with check (auth.uid() = user_id or public.is_admin_user());
drop policy if exists "Vendor update own or admin" on public.vendors;
create policy "Vendor update own or admin" on public.vendors
  for update to authenticated
  using (auth.uid() = user_id or public.is_admin_user())
  with check (auth.uid() = user_id or public.is_admin_user());

drop policy if exists "Anyone can view kiosk partners" on public.kiosk_partners;
create policy "Anyone can view kiosk partners" on public.kiosk_partners
  for select using (true);
drop policy if exists "Kiosk insert own" on public.kiosk_partners;
create policy "Kiosk insert own" on public.kiosk_partners
  for insert to authenticated
  with check (auth.uid() = user_id or public.is_admin_user());
drop policy if exists "Kiosk update own or admin" on public.kiosk_partners;
create policy "Kiosk update own or admin" on public.kiosk_partners
  for update to authenticated
  using (auth.uid() = user_id or public.is_admin_user())
  with check (auth.uid() = user_id or public.is_admin_user());

drop policy if exists "Riders read own or admin" on public.delivery_riders;
create policy "Riders read own or admin" on public.delivery_riders
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin_user());
drop policy if exists "Rider insert own" on public.delivery_riders;
create policy "Rider insert own" on public.delivery_riders
  for insert to authenticated
  with check (auth.uid() = user_id or public.is_admin_user());
drop policy if exists "Rider update own or admin" on public.delivery_riders;
create policy "Rider update own or admin" on public.delivery_riders
  for update to authenticated
  using (auth.uid() = user_id or public.is_admin_user())
  with check (auth.uid() = user_id or public.is_admin_user());

-- Consultations & Chat Messages
drop policy if exists "Consultations participant or doctor queue read" on public.consultations;
create policy "Consultations participant or doctor queue read" on public.consultations
  for select to authenticated
  using (
    public.is_admin_user()
    or exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid())
    or exists (select 1 from public.doctors d where d.id = doctor_id and d.user_id = auth.uid())
    or (doctor_id is null and public.has_role(auth.uid(), 'doctor'::public.app_role))
  );

drop policy if exists "Patients insert consultations" on public.consultations;
create policy "Patients insert consultations" on public.consultations
  for insert to authenticated
  with check (
    public.is_admin_user()
    or exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid())
  );

drop policy if exists "Consultations participant update" on public.consultations;
create policy "Consultations participant update" on public.consultations
  for update to authenticated
  using (
    public.is_admin_user()
    or exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid())
    or exists (select 1 from public.doctors d where d.id = doctor_id and d.user_id = auth.uid())
  );

drop policy if exists "Chat participants select" on public.chat_messages;
create policy "Chat participants select" on public.chat_messages
  for select to authenticated
  using (
    public.is_admin_user()
    or exists (
      select 1 from public.consultations c
      join public.patients p on p.id = c.patient_id
      where c.id = consultation_id and p.user_id = auth.uid()
    )
    or exists (
      select 1 from public.consultations c
      join public.doctors d on d.id = c.doctor_id
      where c.id = consultation_id and d.user_id = auth.uid()
    )
  );

drop policy if exists "Chat participants insert" on public.chat_messages;
create policy "Chat participants insert" on public.chat_messages
  for insert to authenticated
  with check (
    public.is_admin_user()
    or exists (
      select 1 from public.consultations c
      join public.patients p on p.id = c.patient_id
      where c.id = consultation_id and p.user_id = auth.uid()
    )
    or exists (
      select 1 from public.consultations c
      join public.doctors d on d.id = c.doctor_id
      where c.id = consultation_id and d.user_id = auth.uid()
    )
  );

-- Appointments
drop policy if exists "Appointments read patient or doctor" on public.appointments;
create policy "Appointments read patient or doctor" on public.appointments
  for select to authenticated
  using (
    public.is_admin_user()
    or exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid())
    or exists (select 1 from public.doctors d where d.id = doctor_id and d.user_id = auth.uid())
  );

drop policy if exists "Appointments insert patient or doctor" on public.appointments;
create policy "Appointments insert patient or doctor" on public.appointments
  for insert to authenticated
  with check (
    public.is_admin_user()
    or exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid())
    or exists (select 1 from public.doctors d where d.id = doctor_id and d.user_id = auth.uid())
  );

drop policy if exists "Appointments update participant" on public.appointments;
create policy "Appointments update participant" on public.appointments
  for update to authenticated
  using (
    public.is_admin_user()
    or exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid())
    or exists (select 1 from public.doctors d where d.id = doctor_id and d.user_id = auth.uid())
  );

-- Prescriptions & Orders
drop policy if exists "Prescriptions read patient doctor or vendor" on public.prescriptions;
create policy "Prescriptions read patient doctor or vendor" on public.prescriptions
  for select to authenticated
  using (
    public.is_admin_user()
    or exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid())
    or exists (select 1 from public.doctors d where d.id = doctor_id and d.user_id = auth.uid())
    or exists (select 1 from public.vendors v where (v.id = vendor_id or v.id = selected_vendor_id) and v.user_id = auth.uid())
  );

drop policy if exists "Prescriptions insert doctor or admin" on public.prescriptions;
create policy "Prescriptions insert doctor or admin" on public.prescriptions
  for insert to authenticated
  with check (
    public.is_admin_user()
    or exists (select 1 from public.doctors d where d.id = doctor_id and d.user_id = auth.uid())
  );

drop policy if exists "Prescriptions update participant" on public.prescriptions;
create policy "Prescriptions update participant" on public.prescriptions
  for update to authenticated
  using (
    public.is_admin_user()
    or exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid())
    or exists (select 1 from public.doctors d where d.id = doctor_id and d.user_id = auth.uid())
  );

drop policy if exists "Orders read patient vendor or rider" on public.orders;
create policy "Orders read patient vendor or rider" on public.orders
  for select to authenticated
  using (
    public.is_admin_user()
    or exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid())
    or exists (select 1 from public.vendors v where v.id = vendor_id and v.user_id = auth.uid())
    or exists (select 1 from public.delivery_riders r where r.id = delivery_rider_id and r.user_id = auth.uid())
    or (status = 'ready_for_delivery' and delivery_rider_id is null and public.has_role(auth.uid(), 'delivery_rider'::public.app_role))
  );

drop policy if exists "Orders insert patient doctor or admin" on public.orders;
create policy "Orders insert patient doctor or admin" on public.orders
  for insert to authenticated
  with check (
    public.is_admin_user()
    or exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid())
    or public.has_role(auth.uid(), 'doctor'::public.app_role)
  );

drop policy if exists "Orders update participant" on public.orders;
create policy "Orders update participant" on public.orders
  for update to authenticated
  using (
    public.is_admin_user()
    or exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid())
  );

-- Lab Requests
drop policy if exists lab_requests_select_patient on public.lab_requests;
create policy lab_requests_select_patient on public.lab_requests
  for select to authenticated
  using (
    public.is_admin_user()
    or auth.uid() = patient_id
    or exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid())
  );

drop policy if exists lab_requests_select_doctor on public.lab_requests;
create policy lab_requests_select_doctor on public.lab_requests
  for select to authenticated
  using (exists (select 1 from public.doctors d where d.id = doctor_id and d.user_id = auth.uid()));

drop policy if exists lab_requests_insert_doctor on public.lab_requests;
create policy lab_requests_insert_doctor on public.lab_requests
  for insert to authenticated
  with check (exists (select 1 from public.doctors d where d.id = doctor_id and d.user_id = auth.uid()));

drop policy if exists lab_requests_update_doctor on public.lab_requests;
create policy lab_requests_update_doctor on public.lab_requests
  for update to authenticated
  using (exists (select 1 from public.doctors d where d.id = doctor_id and d.user_id = auth.uid()));

drop policy if exists lab_requests_select_vendor on public.lab_requests;
create policy lab_requests_select_vendor on public.lab_requests
  for select to authenticated
  using (exists (select 1 from public.vendors v where v.id = vendor_id and v.user_id = auth.uid()));

drop policy if exists lab_requests_update_vendor on public.lab_requests;
create policy lab_requests_update_vendor on public.lab_requests
  for update to authenticated
  using (exists (select 1 from public.vendors v where v.id = vendor_id and v.user_id = auth.uid()))
  with check (exists (select 1 from public.vendors v where v.id = vendor_id and v.user_id = auth.uid()));

drop policy if exists lab_requests_insert_patient on public.lab_requests;
create policy lab_requests_insert_patient on public.lab_requests
  for insert to authenticated
  with check (auth.uid() = patient_id or exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid()));

drop policy if exists lab_requests_update_patient on public.lab_requests;
create policy lab_requests_update_patient on public.lab_requests
  for update to authenticated
  using (auth.uid() = patient_id or exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid()));

-- Vitals
drop policy if exists "Vitals read own recorder or clinical staff" on public.vitals;
create policy "Vitals read own recorder or clinical staff" on public.vitals
  for select to authenticated
  using (
    public.is_admin_user()
    or recorded_by = auth.uid()
    or exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid())
    or public.has_role(auth.uid(), 'doctor'::public.app_role)
    or public.has_role(auth.uid(), 'vendor'::public.app_role)
  );

drop policy if exists "Vitals insert patient or clinical staff" on public.vitals;
create policy "Vitals insert patient or clinical staff" on public.vitals
  for insert to authenticated
  with check (
    public.is_admin_user()
    or recorded_by = auth.uid()
    or exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid())
    or public.has_role(auth.uid(), 'kiosk_partner'::public.app_role)
    or public.has_role(auth.uid(), 'doctor'::public.app_role)
  );

-- Wallets & Transactions (Users may initialize a zero-balance wallet row on signup; balance mutations stay strictly in SECURITY DEFINER RPCs)
drop policy if exists "Users read own wallet or admin" on public.wallets;
create policy "Users read own wallet or admin" on public.wallets
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin_user());

drop policy if exists "Users init zero wallet" on public.wallets;
create policy "Users init zero wallet" on public.wallets
  for insert to authenticated
  with check (auth.uid() = user_id and balance = 0);

drop policy if exists "Users read own transactions or admin" on public.transactions;
create policy "Users read own transactions or admin" on public.transactions
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin_user());

-- Notifications & Audit Logs
drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin_user());

drop policy if exists "Users update own notifications" on public.notifications;
create policy "Users update own notifications" on public.notifications
  for update to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Authenticated insert notifications" on public.notifications;
create policy "Authenticated insert notifications" on public.notifications
  for insert to authenticated
  with check (true);

create or replace function public.stamp_audit_log_actor()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  NEW.actor_id := auth.uid();
  return NEW;
end;
$$;

drop trigger if exists trg_stamp_audit_log_actor on public.audit_logs;
create trigger trg_stamp_audit_log_actor
  before insert on public.audit_logs
  for each row execute function public.stamp_audit_log_actor();

drop policy if exists "Admins read audit logs" on public.audit_logs;
create policy "Admins read audit logs" on public.audit_logs
  for select to authenticated
  using (public.is_admin_user());

drop policy if exists "Authenticated insert audit logs" on public.audit_logs;
create policy "Authenticated insert audit logs" on public.audit_logs
  for insert to authenticated
  with check (auth.uid() is not null);

-- 9. Realtime Subscriptions
do $$
declare
  t text;
begin
  foreach t in array array['consultations', 'chat_messages', 'orders', 'lab_requests', 'notifications'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception
      when duplicate_object then null;
      when undefined_object then null;
    end;
  end loop;
end $$;
