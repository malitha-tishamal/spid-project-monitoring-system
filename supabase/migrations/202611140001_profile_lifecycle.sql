-- SPID profile lifecycle: updated_at tracking, soft delete and extra audit
-- events for account management. Apply after 202611130002_roles_districts.sql.

alter table public.profiles
  add column if not exists updated_at timestamptz not null default now();

alter table public.profiles
  add column if not exists deleted_at timestamptz;

create index if not exists profiles_deleted_at_idx on public.profiles (deleted_at);

-- Keep updated_at fresh on every row update.
create or replace function public.touch_profile_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute procedure public.touch_profile_updated_at();

-- New audit events for account management actions.
do $$
begin
  alter type public.audit_event add value if not exists 'account_updated';
  alter type public.audit_event add value if not exists 'account_deleted';
end $$;

-- Optional free-text detail (e.g. old -> new values) on audit rows.
alter table public.auth_audit_log
  add column if not exists details text;

-- Email ownership verification timestamp (set once the address is confirmed).
alter table public.profiles
  add column if not exists email_verified_at timestamptz;
