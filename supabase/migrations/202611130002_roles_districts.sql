-- SPID Progress Management System: Provincial Director role, district scope and
-- contact number. Apply after 202611130001_account_lifecycle.sql.
--
-- Run section 1 on its own before the rest: PostgreSQL cannot use a new enum
-- value in the same transaction that adds it.

-- ---------------------------------------------------------------------------
-- 1. Role enum
-- ---------------------------------------------------------------------------

alter type public.portal_role add value if not exists 'provincial_director';

-- ---------------------------------------------------------------------------
-- 2. Profile columns
-- ---------------------------------------------------------------------------

alter table public.profiles add column if not exists district text;
alter table public.profiles add column if not exists phone text;

create index if not exists profiles_district_idx on public.profiles (district);

-- District must be one of the three Southern Province offices. The Provincial
-- Director is province-wide and stores no district.
alter table public.profiles drop constraint if exists profiles_district_check;
alter table public.profiles
  add constraint profiles_district_check
  check (
    district is null
    or district in ('Galle', 'Matara', 'Hambantota')
  );

-- ---------------------------------------------------------------------------
-- 3. Governance checks: Provincial Director and Administrator
-- ---------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('provincial_director', 'admin')
      and status = 'active'
  );
$$;

-- ---------------------------------------------------------------------------
-- 4. Signup trigger: every new account starts pending
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_official()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.portal_role;
begin
  v_role := coalesce((new.raw_app_meta_data ->> 'role')::public.portal_role, 'technical_officer');

  insert into public.profiles (
    id,
    email,
    full_name,
    phone,
    designation,
    district,
    role,
    status
  )
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'phone',
    new.raw_user_meta_data ->> 'designation',
    nullif(new.raw_user_meta_data ->> 'district', ''),
    v_role,
    'pending'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Column privileges
-- ---------------------------------------------------------------------------

revoke update on public.profiles from anon, authenticated;
grant update (
  full_name,
  designation,
  phone,
  district
) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Bootstrap the Provincial Director
-- ---------------------------------------------------------------------------
-- 1) Authentication > Users > Add user: jayasuriya@spid.gov.lk (confirm email).
-- 2) Run this once, replacing the email:
--
-- update auth.users
--    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
--        || '{"role":"provincial_director"}'::jsonb
--  where email = 'jayasuriya@spid.gov.lk';
--
-- insert into public.profiles (
--   id, email, full_name, phone, designation, district, role, status, approved_at
-- )
-- select id,
--        email,
--        'K. Jayasuriya',
--        '771234567',
--        'Provincial Director',
--        null,
--        'provincial_director',
--        'active',
--        now()
--   from auth.users
--  where email = 'jayasuriya@spid.gov.lk'
-- on conflict (id) do update
--   set role = 'provincial_director',
--       district = null,
--       status = 'active',
--       approved_at = now();
