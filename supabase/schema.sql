-- SPIPMS portal roles and officer directory.
-- Apply this file first, then supabase/migrations/202611130001_account_lifecycle.sql
-- (statuses, lock-out counters, approval fields, audit log).
-- Role checks in middleware read auth.users.app_metadata.role, so every
-- account created by the Provincial Director's Office must carry that claim.

create type public.portal_role as enum ('admin', 'technical_officer');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text,
  designation text,
  role public.portal_role not null default 'technical_officer',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Officers can read their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Administrators can read every profile"
  on public.profiles for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create function public.handle_new_official()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, designation, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'designation',
    coalesce((new.raw_app_meta_data ->> 'role')::public.portal_role, 'technical_officer')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_official();

-- Account provisioning:
-- 1. Officers self-register at /register; the lifecycle migration makes every
--    new profile start as "pending" (technical_officer) until an admin approves.
-- 2. The Provincial Director creates the first admin from the Supabase Dashboard
--    (Authentication > Users) and runs the bootstrap block at the end of
--    supabase/migrations/202611130001_account_lifecycle.sql.
-- 3. Set app_metadata: { "role": "admin" | "technical_officer" } and
--    user_metadata: { "full_name": "...", "designation": "...", "division": "..." }.
