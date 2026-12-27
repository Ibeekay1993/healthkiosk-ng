-- HealthKiosk NG: Accredited Hospital Directory + Doctor Affiliation & Submission Queue
-- Ready for bulk import of NHIS/NHIA-accredited hospitals (Osun, Kogi, and nationwide).
-- Safe to re-run (idempotent).

create table if not exists public.hospitals (
  id uuid primary key default gen_random_uuid(),
  nhia_code text unique,
  name text not null,
  state text,
  lga text,
  address text,
  latitude double precision,
  longitude double precision,
  facility_level text default 'secondary',
  source text not null default 'user_submitted',
  is_verified boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_hospitals_state_lga_verified
  on public.hospitals (state, lga, is_verified);

create index if not exists idx_hospitals_name_lower
  on public.hospitals (lower(name));

alter table public.hospitals enable row level security;

drop policy if exists "Authenticated users read verified or own hospitals" on public.hospitals;
create policy "Authenticated users read verified or own hospitals" on public.hospitals
  for select to authenticated
  using (
    is_verified = true
    or created_by = auth.uid()
    or public.is_admin_user()
  );

drop policy if exists "Authenticated users submit unlisted hospitals" on public.hospitals;
create policy "Authenticated users submit unlisted hospitals" on public.hospitals
  for insert to authenticated
  with check (
    created_by = auth.uid()
    and is_verified = false
    and source = 'user_submitted'
  );

drop policy if exists "Admins manage hospitals" on public.hospitals;
create policy "Admins manage hospitals" on public.hospitals
  for all to authenticated
  using (public.is_admin_user())
  with check (public.is_admin_user());

-- Persist doctor hospital affiliation directly on doctors profile
alter table public.doctors
  add column if not exists hospital_affiliation text;

-- Private Object Storage bucket for verification documents (no base64 blobs in Postgres, no public URLs)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'verification-documents',
  'verification-documents',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

drop policy if exists "Users upload own verification docs" on storage.objects;
create policy "Users upload own verification docs" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'verification-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users read own verification docs" on storage.objects;
create policy "Users read own verification docs" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'verification-documents'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin_user()
    )
  );

drop policy if exists "Users delete own verification docs" on storage.objects;
create policy "Users delete own verification docs" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'verification-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
