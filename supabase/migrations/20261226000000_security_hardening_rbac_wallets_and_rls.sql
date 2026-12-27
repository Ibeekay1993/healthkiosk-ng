-- Security Hardening Migration (adapted from Ronsberger engineering audit standards for HealthKiosk NG)
-- 1. Lock down profiles privileged columns (role, status) against client-side privilege escalation
-- 2. Lock down partner verified flags against self-verification
-- 3. Lock down wallets, transactions, and update_wallet() against arbitrary balance tampering
-- 4. Provide atomic server-side RPCs for consultation claim, pharmacy dispense, rider accept/complete, and withdrawals
-- 5. Add tamper-resistant audit_logs table with forced auth.uid() attribution
-- 6. Harden handle_new_user() against Admin role self-assignment on signup

create or replace function public.is_admin_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = auth.uid()
      and ur.role = 'admin'::public.app_role
  )
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and lower(coalesce(p.role, '')) = 'admin'
  );
$$;

revoke all on function public.is_admin_user() from public;
grant execute on function public.is_admin_user() to authenticated, service_role;

-- 1. Prevent privilege escalation during user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  safe_display_role text;
  safe_app_role public.app_role;
begin
  requested_role := coalesce(new.raw_user_meta_data->>'role', 'Patient');

  -- Never allow self-registration as Admin via signup metadata
  safe_display_role := case requested_role
    when 'Doctor' then 'Doctor'
    when 'Pharmacy Partner' then 'Pharmacy Partner'
    when 'Laboratory Partner' then 'Laboratory Partner'
    when 'Health Kiosk Partner' then 'Health Kiosk Partner'
    when 'Delivery Rider' then 'Delivery Rider'
    else 'Patient'
  end;

  safe_app_role := case safe_display_role
    when 'Doctor' then 'doctor'::public.app_role
    when 'Pharmacy Partner' then 'vendor'::public.app_role
    when 'Laboratory Partner' then 'vendor'::public.app_role
    when 'Health Kiosk Partner' then 'kiosk_partner'::public.app_role
    when 'Delivery Rider' then 'delivery_rider'::public.app_role
    else 'patient'::public.app_role
  end;

  insert into public.profiles (id, full_name, email, role, status, onboarding_completed)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.email,
    safe_display_role,
    case when safe_display_role = 'Patient' then 'approved' else 'pending' end,
    false
  )
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, safe_app_role)
  on conflict do nothing;

  return new;
end;
$$;

-- 2. Prevent non-admin users from altering their own role or approval status on profiles
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow server/service role & existing admins
  if current_user in ('service_role', 'postgres', 'supabase_admin') or public.is_admin_user() then
    return new;
  end if;

  -- Block self-elevation to Admin
  if lower(coalesce(new.role, '')) = 'admin' and lower(coalesce(old.role, '')) <> 'admin' then
    raise exception 'Unauthorized role elevation';
  end if;

  -- Lock role after initial onboarding completion
  if old.onboarding_completed = true and new.role is distinct from old.role then
    raise exception 'Cannot modify role after onboarding';
  end if;

  -- Non-admins cannot self-approve after being pending or rejected
  if new.status is distinct from old.status then
    if not (
      old.onboarding_completed = false
      and new.onboarding_completed = true
      and (
        (coalesce(new.role, old.role) = 'Patient' and new.status = 'approved')
        or new.status = 'pending'
      )
    ) then
      raise exception 'Only administrators can change approval status';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.protect_profile_privileged_columns() from public, anon, authenticated;

drop trigger if exists trg_protect_profile_privileged_columns on public.profiles;
create trigger trg_protect_profile_privileged_columns
before update on public.profiles
for each row
execute function public.protect_profile_privileged_columns();

-- 3. Prevent partners from self-verifying (F14 equivalent)
create or replace function public.protect_partner_verified_column()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_user in ('service_role', 'postgres', 'supabase_admin') or public.is_admin_user() then
    return new;
  end if;

  if new.verified is distinct from old.verified and new.verified = true then
    raise exception 'Only administrators can verify partner accounts';
  end if;

  return new;
end;
$$;

revoke all on function public.protect_partner_verified_column() from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['doctors', 'vendors', 'delivery_riders', 'kiosk_partners'] loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format('drop trigger if exists trg_protect_partner_verified on public.%I;', t);
      execute format(
        'create trigger trg_protect_partner_verified before update on public.%I for each row execute function public.protect_partner_verified_column();',
        t
      );
    end if;
  end loop;
end $$;

-- 4. Financial Lockdown: remove direct wallet/transaction tampering from client sessions
drop policy if exists "Users can update own wallet" on public.wallets;
drop policy if exists "Users can insert own transactions" on public.transactions;

revoke all on function public.update_wallet(uuid, numeric) from public, anon, authenticated;
grant execute on function public.update_wallet(uuid, numeric) to service_role;

-- Atomic consultation claim by verified Doctor
create or replace function public.claim_consultation(consultation_id_arg uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_doctor_id uuid;
begin
  select d.id into v_doctor_id
  from public.doctors d
  where d.user_id = auth.uid()
    and d.verified = true
  limit 1;

  if v_doctor_id is null then
    raise exception 'Verified doctor profile required';
  end if;

  update public.consultations
  set
    doctor_id = v_doctor_id,
    status = 'in_progress',
    payment_status = coalesce(payment_status, 'held'),
    consultation_fee = coalesce(consultation_fee, 2500),
    payment_method = coalesce(payment_method, 'monnify_transfer')
  where id = consultation_id_arg
    and doctor_id is null
    and status in ('pending', 'awaiting_doctor');

  if not found then
    raise exception 'Consultation unavailable or already claimed';
  end if;
end;
$$;

revoke all on function public.claim_consultation(uuid) from public;
grant execute on function public.claim_consultation(uuid) to authenticated;

-- Atomic dispense by verified Pharmacy Vendor
create or replace function public.dispense_prescription_order(order_id_arg uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_vendor_id uuid;
  v_total numeric;
  v_payout numeric;
begin
  select v.id into v_vendor_id
  from public.vendors v
  where v.user_id = auth.uid()
    and v.verified = true
  limit 1;

  if v_vendor_id is null then
    raise exception 'Verified pharmacy account required';
  end if;

  select total_amount into v_total
  from public.orders
  where id = order_id_arg
    and vendor_id = v_vendor_id
    and status in ('pending', 'confirmed')
  for update;

  if not found then
    raise exception 'Order not found or already dispensed';
  end if;

  v_payout := greatest(coalesce(v_total, 0) * 0.1, 500);

  update public.orders
  set status = 'ready_for_delivery', pharmacy_confirmed = true, updated_at = now()
  where id = order_id_arg;

  perform public.update_wallet(auth.uid(), v_payout);
  insert into public.transactions (user_id, amount, type, source, status)
  values (auth.uid(), v_payout, 'payout', 'Pharmacy dispense payout', 'available');
end;
$$;

revoke all on function public.dispense_prescription_order(uuid) from public;
grant execute on function public.dispense_prescription_order(uuid) to authenticated;

-- Atomic delivery acceptance & completion by verified Rider
create or replace function public.accept_delivery_order(order_id_arg uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rider_id uuid;
begin
  select r.id into v_rider_id
  from public.delivery_riders r
  where r.user_id = auth.uid()
    and r.verified = true
  limit 1;

  if v_rider_id is null then
    raise exception 'Verified rider account required';
  end if;

  update public.orders
  set delivery_rider_id = v_rider_id, status = 'in_transit', updated_at = now()
  where id = order_id_arg
    and delivery_rider_id is null
    and status = 'ready_for_delivery';

  if not found then
    raise exception 'Delivery job no longer available';
  end if;
end;
$$;

revoke all on function public.accept_delivery_order(uuid) from public;
grant execute on function public.accept_delivery_order(uuid) to authenticated;

create or replace function public.complete_delivery_order(order_id_arg uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rider_id uuid;
  v_fee numeric := 800;
begin
  select r.id into v_rider_id
  from public.delivery_riders r
  where r.user_id = auth.uid()
    and r.verified = true
  limit 1;

  if v_rider_id is null then
    raise exception 'Verified rider account required';
  end if;

  select coalesce(delivery_fee, 800) into v_fee
  from public.orders
  where id = order_id_arg
    and delivery_rider_id = v_rider_id
    and status = 'in_transit'
  for update;

  if not found then
    raise exception 'Active delivery not found';
  end if;

  update public.orders
  set status = 'delivered', updated_at = now()
  where id = order_id_arg;

  perform public.update_wallet(auth.uid(), v_fee);
  insert into public.transactions (user_id, amount, type, source, status)
  values (auth.uid(), v_fee, 'payout', 'Delivery completed', 'available');
end;
$$;

revoke all on function public.complete_delivery_order(uuid) from public;
grant execute on function public.complete_delivery_order(uuid) to authenticated;

-- Atomic withdrawal request with negative-balance protection
create or replace function public.request_wallet_withdrawal(
  amount_arg numeric,
  destination_arg text default 'Bank Transfer'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance numeric;
begin
  if amount_arg is null or amount_arg <= 0 then
    raise exception 'Withdrawal amount must be positive';
  end if;

  select balance into v_balance
  from public.wallets
  where user_id = auth.uid()
  for update;

  if not found or v_balance < amount_arg then
    raise exception 'Insufficient wallet balance';
  end if;

  perform public.update_wallet(auth.uid(), -amount_arg);
  insert into public.transactions (user_id, amount, type, source, status)
  values (auth.uid(), amount_arg, 'withdrawal', coalesce(nullif(trim(destination_arg), ''), 'Bank Transfer'), 'processed');
end;
$$;

revoke all on function public.request_wallet_withdrawal(numeric, text) from public;
grant execute on function public.request_wallet_withdrawal(numeric, text) to authenticated;

-- 5. Tamper-resistant audit log table (prevents actor forgery)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null default auth.uid(),
  action text not null,
  target_type text,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.audit_logs enable row level security;

create or replace function public.stamp_audit_log_actor()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_user not in ('service_role', 'postgres', 'supabase_admin') then
    new.actor_id := auth.uid();
  end if;
  return new;
end;
$$;

revoke all on function public.stamp_audit_log_actor() from public, anon, authenticated;

drop trigger if exists trg_stamp_audit_log_actor on public.audit_logs;
create trigger trg_stamp_audit_log_actor
before insert on public.audit_logs
for each row
execute function public.stamp_audit_log_actor();

drop policy if exists "Admins read audit logs" on public.audit_logs;
create policy "Admins read audit logs" on public.audit_logs
  for select to authenticated
  using (public.is_admin_user());

drop policy if exists "Authenticated insert audit logs" on public.audit_logs;
create policy "Authenticated insert audit logs" on public.audit_logs
  for insert to authenticated
  with check (actor_id = auth.uid());
