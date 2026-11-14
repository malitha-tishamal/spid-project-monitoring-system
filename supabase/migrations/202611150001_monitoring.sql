-- SPID Project Monitoring: districts, projects, photos, progress updates,
-- milestones, documents, activity feed and settings. Apply after
-- 202611140001_profile_lifecycle.sql.

-- ---------------------------------------------------------------- districts
create table if not exists public.districts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  short_code text not null,
  deo_name text,
  deo_phone text,
  cover_image_url text,
  cover_image_path text,
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create or replace function public.touch_district_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end; $$;
drop trigger if exists districts_touch on public.districts;
create trigger districts_touch before update on public.districts
  for each row execute procedure public.touch_district_updated_at();

-- ----------------------------------------------------------------- projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  district_id uuid not null references public.districts(id) on delete restrict,
  contractor text,
  engineer text,
  project_type text,
  budget_allocated numeric(14,2) not null default 0,
  budget_utilised numeric(14,2) not null default 0,
  physical_progress numeric(5,2) not null default 0 check (physical_progress between 0 and 100),
  financial_progress numeric(5,2) not null default 0 check (financial_progress between 0 and 100),
  status text not null default 'monitoring',
  cover_photo_id uuid,
  start_date date,
  end_date date,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists projects_district_idx on public.projects (district_id) where deleted_at is null;
create index if not exists projects_status_idx on public.projects (status) where deleted_at is null;
create index if not exists projects_updated_idx on public.projects (updated_at desc) where deleted_at is null;
create index if not exists projects_created_idx on public.projects (created_at desc) where deleted_at is null;

create or replace function public.touch_project_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end; $$;
drop trigger if exists projects_touch on public.projects;
create trigger projects_touch before update on public.projects
  for each row execute procedure public.touch_project_updated_at();

-- ------------------------------------------------------------- project photos
create table if not exists public.project_photos (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  url text not null,
  thumb_url text,
  path text,
  caption text,
  taken_at date,
  milestone_id uuid,
  uploaded_by uuid references auth.users(id) on delete set null,
  is_cover boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists project_photos_project_idx on public.project_photos (project_id) where deleted_at is null;

-- Hard cap: max 20 live photos per project.
create or replace function public.enforce_photo_limit()
returns trigger language plpgsql as $$
declare live_count int;
begin
  if new.deleted_at is null then
    select count(*) into live_count
      from public.project_photos
      where project_id = new.project_id and deleted_at is null and id <> new.id;
    if live_count >= 20 then
      raise exception 'PHOTO_LIMIT: this project already has 20 photos';
    end if;
  end if;
  return new;
end; $$;
drop trigger if exists project_photos_limit on public.project_photos;
create trigger project_photos_limit before insert or update on public.project_photos
  for each row execute procedure public.enforce_photo_limit();

-- --------------------------------------------------------- progress updates
create table if not exists public.progress_updates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  physical_old numeric(5,2),
  physical_new numeric(5,2),
  financial_old numeric(5,2),
  financial_new numeric(5,2),
  status text,
  remarks text,
  submitted_by uuid references auth.users(id) on delete set null,
  state text not null default 'pending' check (state in ('pending','approved','returned')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_comment text,
  created_at timestamptz not null default now()
);

create index if not exists progress_updates_project_idx on public.progress_updates (project_id, created_at desc);
create index if not exists progress_updates_state_idx on public.progress_updates (state) where state = 'pending';

-- ---------------------------------------------------------------- milestones
create table if not exists public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  due_date date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists project_milestones_project_idx on public.project_milestones (project_id) where deleted_at is null;

-- --------------------------------------------------------------- documents
create table if not exists public.project_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  path text not null,
  size_bytes bigint,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists project_documents_project_idx on public.project_documents (project_id) where deleted_at is null;

-- ----------------------------------------------------------------- activity
create table if not exists public.activity_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete set null,
  district_id uuid references public.districts(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text,
  kind text not null,
  title text not null,
  detail text,
  link text,
  created_at timestamptz not null default now()
);

create index if not exists activity_events_created_idx on public.activity_events (created_at desc);
create index if not exists activity_events_district_idx on public.activity_events (district_id, created_at desc);

-- ----------------------------------------------------------------- settings
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (key, value) values
  ('fiscal_year', '{"label":"FY 2026/27","start":"2026-01-01","end":"2026-12-31"}'::jsonb),
  ('project_statuses', '{"monitoring":{"label":"Monitoring","color":"#6366F1"},"on_track":{"label":"On track","color":"#10B981"},"near_completion":{"label":"Near completion","color":"#0EA5E9"},"delayed":{"label":"Delayed","color":"#F59E0B"},"on_hold":{"label":"On hold","color":"#64748B"}}'::jsonb),
  ('overview_top_projects', '5'::jsonb)
on conflict (key) do nothing;

-- -------------------------------------------------------------------- RLS
alter table public.districts enable row level security;
alter table public.projects enable row level security;
alter table public.project_photos enable row level security;
alter table public.progress_updates enable row level security;
alter table public.project_milestones enable row level security;
alter table public.project_documents enable row level security;
alter table public.activity_events enable row level security;
alter table public.app_settings enable row level security;

-- Authenticated portal users may read monitoring data; writes go through
-- service-role server actions which enforce the role matrix.
do $$
declare t text;
begin
  foreach t in array array[
    'districts','projects','project_photos','progress_updates',
    'project_milestones','project_documents','activity_events','app_settings'
  ] loop
    execute format(
      'drop policy if exists monitoring_read on public.%I;
       create policy monitoring_read on public.%I for select to authenticated using (true);',
      t, t
    );
  end loop;
end $$;
