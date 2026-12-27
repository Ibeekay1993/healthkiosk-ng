-- WARNING: Development reset. This will DROP data in these tables.
-- Run once in Supabase SQL Editor.

-- 0. Ensure required extension for gen_random_uuid() exists
create extension if not exists "pgcrypto";

-- 1. Drop dependent objects (safe to re-run)
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();
drop trigger if exists consultations_updated_at on public.consultations;
drop function if exists public.set_updated_at();

drop table if exists public.chat_messages cascade;
drop table if exists public.consultations cascade;
drop table if exists public.doctors cascade;
drop table if exists public.patients cascade;
drop table if exists public.profiles cascade;

-- 2. Create profiles (extends auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','doctor','patient')),
  display_name text,
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;

create policy profiles_select_own on public.profiles
  for select
  using (auth.uid() = id);

create policy profiles_update_own on public.profiles
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- allow admins to read all profiles (optional)
create policy profiles_admin_read on public.profiles
  for select
  to authenticated
  using ((auth.jwt() ->> 'role') = 'admin');

-- 3. Patients
create table public.patients (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text,
  last_name text,
  date_of_birth date,
  gender text,
  phone text,
  address text,
  created_at timestamptz default now()
);

alter table public.patients enable row level security;

create policy patients_select_own on public.patients
  for select
  using (auth.uid() = id);

create policy patients_update_own on public.patients
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy patients_insert_for_self on public.patients
  for insert
  with check (auth.uid() = id);

-- 4. Doctors
create table public.doctors (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text,
  last_name text,
  specialty text,
  phone text,
  created_at timestamptz default now()
);

alter table public.doctors enable row level security;

create policy doctors_select_own on public.doctors
  for select
  using (auth.uid() = id);

create policy doctors_update_own on public.doctors
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy doctors_insert_for_self on public.doctors
  for insert
  with check (auth.uid() = id);

-- 5. Consultations
create table public.consultations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  doctor_id uuid references public.doctors(id) on delete set null,
  status text not null check (status in ('pending','awaiting_doctor','live','completed','cancelled')),
  symptoms text,
  ai_triage_result jsonb,
  payment_method text default 'monnify_transfer',
  payment_status text not null default 'held',
  consultation_fee numeric not null default 2500,
  doctor_completed_at timestamptz,
  patient_confirmed_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.consultations enable row level security;

-- Patients: read their consultations
create policy consultations_select_patient on public.consultations
  for select
  using (auth.uid() = patient_id);

-- Doctors: read consultations assigned to them
create policy consultations_select_doctor on public.consultations
  for select
  using (auth.uid() = doctor_id);

-- Patients: create consultations for themselves
create policy consultations_insert_patient on public.consultations
  for insert
  with check (auth.uid() = patient_id);

-- Doctors: update consultations assigned to them (e.g., status, ai_triage_result)
create policy consultations_update_doctor on public.consultations
  for update
  using (auth.uid() = doctor_id)
  with check (auth.uid() = doctor_id);

-- Admins: allow full access based on JWT role claim (optional)
create policy consultations_admin_all on public.consultations
  for all
  using ((auth.jwt() ->> 'role') = 'admin')
  with check ((auth.jwt() ->> 'role') = 'admin');

-- 6. Chat messages (linked to consultations)
create table public.chat_messages (
  id bigserial primary key,
  consultation_id uuid not null references public.consultations(id) on delete cascade,
  sender_id uuid not null references auth.users(id),
  sender_type text not null check (sender_type in ('patient','doctor','ai')),
  message text not null,
  created_at timestamptz default now()
);

alter table public.chat_messages enable row level security;

-- Participants (patient or doctor of the consultation) can read messages
create policy chat_messages_select_participant on public.chat_messages
  for select
  using (
    exists (
      select 1 from public.consultations c
      where c.id = consultation_id
        and (c.patient_id = auth.uid() or c.doctor_id = auth.uid())
    )
  );

-- Participants can insert messages into their consultations
create policy chat_messages_insert_participant on public.chat_messages
  for insert
  with check (
    exists (
      select 1 from public.consultations c
      where c.id = consultation_id
        and (c.patient_id = auth.uid() or c.doctor_id = auth.uid())
    )
  );

-- Optionally allow admins to read all chat (uncomment if desired)
-- create policy chat_messages_admin on public.chat_messages
--   for select
--   using ((auth.jwt() ->> 'role') = 'admin');

-- 7. Indexes for performance
create index if not exists idx_consultations_patient on public.consultations(patient_id);
create index if not exists idx_consultations_doctor on public.consultations(doctor_id);
create index if not exists idx_chat_consultation on public.chat_messages(consultation_id);
create index if not exists idx_chat_sender on public.chat_messages(sender_id);

-- 8. Trigger: consultations.updated_at
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger consultations_updated_at
before update on public.consultations
for each row execute procedure public.set_updated_at();

-- 8b. Doctor and patient payment release flow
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
    doctor_completed_at = now()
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
    patient_confirmed_at = now()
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

-- 9. Signup trigger: create profile and patient row on auth.users insert
-- SECURITY DEFINER so it can run when the insert is performed by auth system
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  -- Insert into profiles with default role = 'patient' if not exists
  begin
    insert into public.profiles (id, role, created_at)
    values (new.id, 'patient', now());
  exception when unique_violation then
    -- already exists, ignore
    null;
  end;

  -- Insert a patient row stub (so patient-specific queries work); skip if exists
  begin
    insert into public.patients (id, created_at)
    values (new.id, now());
  exception when unique_violation then
    null;
  end;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- 10. Realtime publication: add chat_messages table (idempotent)
do $$
begin
  alter publication supabase_realtime add table public.chat_messages;
exception when duplicate_object then
  -- already added; do nothing
  null;
end $$;

-- 11. Ensure RLS is ON for all tables (explicitly)
alter table public.profiles enable row level security;
alter table public.patients enable row level security;
alter table public.doctors enable row level security;
alter table public.consultations enable row level security;
alter table public.chat_messages enable row level security;

-- 12. Quick note / debug helpers (you can run these manually to test)
-- -- Current user's profile (run in SQL Editor while authenticated):
-- select * from public.profiles where id = auth.uid();

-- -- Check table list:
-- select table_name from information_schema.tables where table_schema = 'public';

-- End of script.
