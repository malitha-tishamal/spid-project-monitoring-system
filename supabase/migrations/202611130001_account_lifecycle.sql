-- SPIPMS account lifecycle, lock-out and audit trail.
-- Apply in the Supabase SQL editor after the base profiles table exists.

-- ---------------------------------------------------------------------------
-- 1. Enums and profile columns
-- ---------------------------------------------------------------------------

do $$
begin
  create type public.account_status as enum (
    'pending',
    'active',
    'blocked',
    'rejected',
    'deactivated'
  );
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.audit_event as enum (
    'login_success',
    'login_failed',
    'account_blocked',
    'account_approved',
    'account_rejected',
    'account_unblocked',
    'password_reset_requested',
    'password_changed',
    'session_expired',
    'logout'
  );
exception
  when duplicate_object then null;
end $$;

do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'status'
  ) then
    alter table public.profiles
      add column status public.account_status not null default 'pending';
    -- Accounts provisioned before the lifecycle existed are already active.
    update public.profiles set status = 'active';
  end if;
end $$;

alter table public.profiles add column if not exists division text;
alter table public.profiles add column if not exists failed_attempts integer not null default 0;
alter table public.profiles add column if not exists last_failed_at timestamptz;
alter table public.profiles add column if not exists blocked_at timestamptz;
alter table public.profiles add column if not exists blocked_reason text;
alter table public.profiles add column if not exists approved_by uuid references public.profiles (id) on delete set null;
alter table public.profiles add column if not exists approved_at timestamptz;
alter table public.profiles add column if not exists last_login_at timestamptz;

create index if not exists profiles_status_idx on public.profiles (status);
create index if not exists profiles_email_lower_idx on public.profiles (lower(email));

-- ---------------------------------------------------------------------------
-- 2. Helper functions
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
      and role = 'admin'
      and status = 'active'
  );
$$;

create or replace function public.register_failed_login(p_email text)
returns table (status public.account_status, failed_attempts integer, blocked boolean)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  update public.profiles p
     set failed_attempts = p.failed_attempts + 1,
         last_failed_at = now(),
         status = case
           when p.failed_attempts + 1 >= 5 then 'blocked'::public.account_status
           else p.status
         end,
         blocked_at = case
           when p.failed_attempts + 1 >= 5 then now()
           else p.blocked_at
         end,
         blocked_reason = case
           when p.failed_attempts + 1 >= 5 then 'Too many failed sign-in attempts'
           else p.blocked_reason
         end
   where lower(p.email) = lower(trim(p_email))
  returning p.status, p.failed_attempts, (p.failed_attempts >= 5);
end;
$$;

create or replace function public.reset_failed_login(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles
     set failed_attempts = 0,
         last_failed_at = null,
         last_login_at = now()
   where id = p_user_id;
$$;

revoke all on function public.register_failed_login(text) from public, anon, authenticated;
revoke all on function public.reset_failed_login(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Signup trigger: every new account starts pending
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_official()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (
    id,
    email,
    full_name,
    designation,
    division,
    role,
    status
  )
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'designation',
    new.raw_user_meta_data ->> 'division',
    coalesce((new.raw_app_meta_data ->> 'role')::public.portal_role, 'technical_officer'),
    'pending'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_official();

-- ---------------------------------------------------------------------------
-- 4. Audit log
-- ---------------------------------------------------------------------------

create table if not exists public.auth_audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  email text not null,
  event public.audit_event not null,
  ip text,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists auth_audit_log_created_at_idx
  on public.auth_audit_log (created_at desc);

alter table public.auth_audit_log enable row level security;

drop policy if exists "Administrators can read the audit log" on public.auth_audit_log;
create policy "Administrators can read the audit log"
  on public.auth_audit_log for select
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- 5. Profiles RLS: users read their own row; only admins mutate
-- ---------------------------------------------------------------------------

drop policy if exists "Administrators can read every profile" on public.profiles;
create policy "Administrators can read every profile"
  on public.profiles for select
  using (public.is_admin());

drop policy if exists "Administrators can update profiles" on public.profiles;
create policy "Administrators can update profiles"
  on public.profiles for update
  using (public.is_admin())
  with check (public.is_admin());

-- Self-service updates of sensitive columns are blocked: no update policy for
-- non-admin users, and column privileges are narrowed below.
revoke update on public.profiles from anon, authenticated;
grant update (
  full_name,
  designation,
  division
) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Bootstrap the first Provincial Director
-- ---------------------------------------------------------------------------
-- 1) Authentication > Users > Add user: jayasuriya@spid.gov.lk (confirm email).
-- 2) Run this once, replacing the email:
--
-- update auth.users
--    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
--        || '{"role":"admin"}'::jsonb
--  where email = 'jayasuriya@spid.gov.lk';
--
-- insert into public.profiles (
--   id, email, full_name, designation, division, role, status, approved_at
-- )
-- select id,
--        email,
--        'K. Jayasuriya',
--        'Provincial Director',
--        'Provincial Director''s Office',
--        'admin',
--        'active',
--        now()
--   from auth.users
--  where email = 'jayasuriya@spid.gov.lk'
-- on conflict (id) do update
--   set role = 'admin',
--       status = 'active',
--       approved_at = now();
