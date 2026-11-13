-- SPID Progress Management System: portal roles, district scope and officer
-- directory. Apply this file first, then the files in supabase/migrations/ in
-- filename order.
-- Role checks in middleware read auth.users.app_metadata.role, so every
-- account created by the Provincial Director's Office must carry that claim.

create type public.portal_role as enum (
  'provincial_director',
  'admin',
  'technical_officer'
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text,
  phone text,
  designation text,
  district text check (district is null or district in ('Galle', 'Matara', 'Hambantota')),
  role public.portal_role not null default 'technical_officer',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Officers can read their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Governance can read every profile"
  on public.profiles for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('provincial_director', 'admin'));

create function public.handle_new_official()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, phone, designation, district, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'phone',
    new.raw_user_meta_data ->> 'designation',
    nullif(new.raw_user_meta_data ->> 'district', ''),
    coalesce((new.raw_app_meta_data ->> 'role')::public.portal_role, 'technical_officer')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_official();

-- Account provisioning:
-- 1. Officers self-register at /register and choose Provincial Director /
--    Administrator or Technical Officer. Administrators and Technical Officers
--    also choose a district office (Galle, Matara, Hambantota). Every new
--    profile starts as "pending" until governance approves it.
-- 2. The Provincial Director creates the first governance account from the
--    Supabase Dashboard (Authentication > Users) and runs the bootstrap block at
--    the end of supabase/migrations/202611130002_roles_districts.sql.
-- 3. Set app_metadata: { "role": "provincial_director" | "admin" |
--    "technical_officer" } and user_metadata: { "full_name": "...",
--    "phone": "77XXXXXXX", "designation": "...", "district": "Galle" }.
