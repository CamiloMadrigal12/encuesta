create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  role text not null default 'metrics' check (role in ('admin', 'metrics', 'survey_user')),
  created_at timestamptz default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  status text default 'active',
  created_by uuid references auth.users(id),
  created_at timestamptz default now()
);

create table if not exists public.survey_users (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  code text unique not null,
  full_name text,
  document_number text,
  phone text,
  email text,
  status text default 'pending' check (status in ('pending', 'completed')),
  device_id text,
  created_at timestamptz default now(),
  answered_at timestamptz
);

create table if not exists public.responses (
  id uuid primary key default gen_random_uuid(),
  survey_user_id uuid not null references public.survey_users(id) on delete cascade,
  response_data jsonb not null,
  created_at timestamptz default now()
);

create index if not exists idx_survey_users_project on public.survey_users(project_id);
create index if not exists idx_survey_users_code on public.survey_users(code);
create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_responses_created_at on public.responses(created_at desc);

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.survey_users enable row level security;
alter table public.responses enable row level security;

drop policy if exists "Profiles can read own profile" on public.profiles;
create policy "Profiles can read own profile" on public.profiles for select using (id = auth.uid());

drop policy if exists "Admins and metrics can read projects" on public.projects;
create policy "Admins and metrics can read projects" on public.projects for select using (
  exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role in ('admin','metrics'))
);

drop policy if exists "Admins can manage projects" on public.projects;
create policy "Admins can manage projects" on public.projects for all using (
  exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);

drop policy if exists "Public can validate survey code" on public.survey_users;
create policy "Public can validate survey code" on public.survey_users for select using (true);

drop policy if exists "Public can update own completed survey user" on public.survey_users;
create policy "Public can update own completed survey user" on public.survey_users for update using (true) with check (true);

drop policy if exists "Admins and metrics can manage survey users" on public.survey_users;
create policy "Admins and metrics can manage survey users" on public.survey_users for all using (
  exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role in ('admin','metrics'))
);

drop policy if exists "Public can insert responses" on public.responses;
create policy "Public can insert responses" on public.responses for insert with check (true);

drop policy if exists "Admins and metrics can read responses" on public.responses;
create policy "Admins and metrics can read responses" on public.responses for select using (
  exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role in ('admin','metrics'))
);
