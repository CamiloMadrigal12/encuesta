-- ================================================
-- ENCUESTA COPACABANA - OCTUBRE 2026
-- ================================================

create extension if not exists pgcrypto;


-- ================================================
-- PERFILES
-- ================================================

create table if not exists public.profiles (

  id uuid
    primary key
    references auth.users(id)
    on delete cascade,

  full_name text,

  email text,

  role text
    not null
    default 'survey_user'
    check (
      role in (
        'admin',
        'metrics',
        'survey_user'
      )
    ),

  created_at timestamptz
    not null
    default now()
);


-- ================================================
-- RESPUESTAS
-- ================================================

create table if not exists public.responses (

  id uuid
    primary key
    default gen_random_uuid(),

  user_id uuid
    not null
    default auth.uid()
    references auth.users(id)
    on delete cascade,

  response_data jsonb
    not null,

  created_at timestamptz
    not null
    default now()
);


-- ================================================
-- COMPATIBILIDAD CON BD ANTERIOR
-- ================================================

alter table public.responses
add column if not exists user_id uuid
references auth.users(id)
on delete cascade;


alter table public.responses
alter column user_id
set default auth.uid();


-- Si todavía existe survey_user_id
-- de la BD anterior, quitamos NOT NULL.

do $$

begin

  if exists (

    select 1

    from information_schema.columns

    where table_schema = 'public'

    and table_name = 'responses'

    and column_name = 'survey_user_id'

  ) then

    alter table public.responses
    alter column survey_user_id
    drop not null;

  end if;

end $$;


-- ================================================
-- ÍNDICES
-- ================================================

create index if not exists
idx_profiles_role
on public.profiles(role);


create index if not exists
idx_responses_user_id
on public.responses(user_id);


create index if not exists
idx_responses_created_at
on public.responses(created_at desc);


-- ================================================
-- CREAR PERFIL AUTOMÁTICAMENTE
-- ================================================

create or replace function
public.handle_new_user()

returns trigger

language plpgsql

security definer

set search_path = public

as $$

begin

  insert into public.profiles (
    id,
    full_name,
    email,
    role
  )

  values (

    new.id,

    coalesce(
      new.raw_user_meta_data
      ->> 'full_name',
      ''
    ),

    new.email,

    'survey_user'

  )

  on conflict (id)
  do nothing;


  return new;

end;

$$;


drop trigger if exists
on_auth_user_created
on auth.users;


create trigger
on_auth_user_created

after insert
on auth.users

for each row

execute procedure
public.handle_new_user();


-- ================================================
-- CREAR PERFILES PARA USUARIOS YA EXISTENTES
-- ================================================

insert into public.profiles (
  id,
  full_name,
  email,
  role
)

select

  u.id,

  coalesce(
    u.raw_user_meta_data ->> 'full_name',
    ''
  ),

  u.email,

  'survey_user'

from auth.users u

left join public.profiles p
on p.id = u.id

where p.id is null;


-- ================================================
-- RLS
-- ================================================

alter table public.profiles
enable row level security;


alter table public.responses
enable row level security;


-- ================================================
-- LEER PERFIL PROPIO
-- ================================================

drop policy if exists
"Users can read own profile"
on public.profiles;


create policy
"Users can read own profile"

on public.profiles

for select

to authenticated

using (
  id = auth.uid()
);


-- ================================================
-- ELIMINAR POLÍTICAS ANTERIORES
-- ================================================

drop policy if exists
"Public can insert responses"
on public.responses;


drop policy if exists
"Authenticated users can insert own responses"
on public.responses;


-- ================================================
-- GUARDAR ENCUESTAS
-- ================================================

create policy
"Authenticated users can insert own responses"

on public.responses

for insert

to authenticated

with check (
  user_id = auth.uid()
);


-- ================================================
-- DASHBOARD
-- ================================================

drop policy if exists
"Admins and metrics can read responses"
on public.responses;


create policy
"Admins and metrics can read responses"

on public.responses

for select

to authenticated

using (

  exists (

    select 1

    from public.profiles p

    where p.id = auth.uid()

    and p.role in (
      'admin',
      'metrics'
    )

  )

);


-- ================================================
-- REALTIME
-- ================================================

do $$

begin

  alter publication
  supabase_realtime

  add table public.responses;

exception

  when duplicate_object then
    null;

end $$;