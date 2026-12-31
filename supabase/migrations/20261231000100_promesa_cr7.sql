-- La promesa de Kelbys: no se corta el pelo hasta que Cristiano Ronaldo llegue a 1.000 goles.
-- Lectura pública de lo que se muestra en la web; toda escritura pasa por el servidor.
-- Reversible: ver el bloque «deshacer» al final.

create table if not exists public.cr7_promise (
  id int primary key default 1 check (id = 1),
  goal int not null default 1000 check (goal > 0),
  -- Goles oficiales de Cristiano ANTES del primer gol registrado en cr7_goals.
  base_count int not null default 0 check (base_count >= 0),
  promise_date date not null default '2026-01-01',
  auto_sync boolean not null default true,
  auto_instagram boolean not null default true,
  final_video_url text,
  -- Estado de la sincronización (lo escribe el servidor).
  next_fixtures jsonb not null default '[]'::jsonb,
  last_schedule_check timestamptz,
  last_goal_check timestamptz,
  last_error text,
  updated_at timestamptz not null default now()
);
insert into public.cr7_promise (id) values (1) on conflict (id) do nothing;

create table if not exists public.cr7_goals (
  id uuid primary key default gen_random_uuid(),
  scored_at timestamptz not null,
  fixture_id bigint,
  -- Clave única del gol en el proveedor (partido + minuto + tipo) para no duplicar.
  event_key text unique,
  minute int,
  team text not null default 'Al-Nassr',
  opponent text,
  opponent_logo text,
  competition text,
  penalty boolean not null default false,
  source text not null default 'auto' check (source in ('auto', 'manual')),
  hidden boolean not null default false,
  ig_posted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists cr7_goals_scored_at on public.cr7_goals (scored_at);

create table if not exists public.cr7_hair_photos (
  id uuid primary key default gen_random_uuid(),
  taken_on date not null,
  image_url text not null,
  caption text,
  created_at timestamptz not null default now()
);
create index if not exists cr7_hair_photos_taken_on on public.cr7_hair_photos (taken_on);

-- Una apuesta por persona (huella anónima del navegador, nunca datos personales).
create table if not exists public.cr7_votes (
  voter text primary key check (length(voter) between 16 and 80),
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  created_at timestamptz not null default now()
);

alter table public.cr7_promise enable row level security;
alter table public.cr7_goals enable row level security;
alter table public.cr7_hair_photos enable row level security;
alter table public.cr7_votes enable row level security;

drop policy if exists cr7_promise_read on public.cr7_promise;
create policy cr7_promise_read on public.cr7_promise for select using (true);
drop policy if exists cr7_goals_read on public.cr7_goals;
create policy cr7_goals_read on public.cr7_goals for select using (not hidden);
drop policy if exists cr7_hair_read on public.cr7_hair_photos;
create policy cr7_hair_read on public.cr7_hair_photos for select using (true);
-- cr7_votes: sin políticas; solo el servidor lee y escribe (los totales se publican agregados).

-- deshacer:
-- drop table if exists public.cr7_votes, public.cr7_hair_photos, public.cr7_goals, public.cr7_promise;
