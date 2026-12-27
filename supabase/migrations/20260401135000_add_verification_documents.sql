alter table public.profiles
add column if not exists verification_documents jsonb not null default '{}'::jsonb;
