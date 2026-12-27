-- Standardize prescription routing and lab requests so nothing auto-routes to the wrong place
alter table public.prescriptions
  add column if not exists consultation_id uuid,
  add column if not exists doctor_id uuid,
  add column if not exists routing_mode text default 'patient_selected',
  add column if not exists fulfillment_mode text default 'either',
  add column if not exists selected_vendor_id uuid,
  add column if not exists fulfillment_status text default 'draft',
  add column if not exists route_notes text,
  add column if not exists reviewed_by_patient boolean default false;

alter table public.orders
  add column if not exists routing_mode text default 'patient_selected',
  add column if not exists fulfillment_mode text default 'delivery',
  add column if not exists dispatch_mode text default 'nearest_available';

create table if not exists public.lab_requests (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  doctor_id uuid references public.doctors(id) on delete set null,
  consultation_id uuid references public.consultations(id) on delete set null,
  vendor_id uuid references public.vendors(id) on delete set null,
  test_items jsonb not null default '[]'::jsonb,
  notes text,
  routing_mode text not null default 'patient_selected',
  fulfillment_mode text not null default 'either',
  status text not null default 'draft',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.lab_requests enable row level security;

drop policy if exists lab_requests_select_patient on public.lab_requests;
create policy lab_requests_select_patient on public.lab_requests
  for select
  using (auth.uid() = patient_id);

drop policy if exists lab_requests_select_doctor on public.lab_requests;
create policy lab_requests_select_doctor on public.lab_requests
  for select
  using (
    exists (
      select 1 from public.doctors d
      where d.id = doctor_id and d.user_id = auth.uid()
    )
  );

drop policy if exists lab_requests_insert_patient on public.lab_requests;
create policy lab_requests_insert_patient on public.lab_requests
  for insert
  with check (auth.uid() = patient_id);

drop policy if exists lab_requests_update_patient on public.lab_requests;
create policy lab_requests_update_patient on public.lab_requests
  for update
  using (auth.uid() = patient_id)
  with check (auth.uid() = patient_id);

create index if not exists idx_lab_requests_patient on public.lab_requests(patient_id);
create index if not exists idx_lab_requests_vendor on public.lab_requests(vendor_id);
create index if not exists idx_lab_requests_status on public.lab_requests(status);
