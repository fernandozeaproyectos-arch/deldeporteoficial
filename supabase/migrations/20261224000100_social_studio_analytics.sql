-- Social Media Studio (carga masiva y programación) y Social Media Analytics
-- (histórico, antes y después). Solo añade tablas y columnas: no borra datos.
-- Para deshacerla, ver el bloque "Reversión" al final.

-- Lotes de programación: un plan (fecha inicial, vídeos por día, horarios,
-- zona, redes y corresponsal) con sus publicaciones en social_posts.
create table if not exists public.social_batches(
 id uuid primary key default gen_random_uuid(),
 name text not null,
 bureau text references public.bureaus(slug) on delete set null,
 targets jsonb not null default '[]',
 time_zone text not null default 'Europe/Madrid',
 per_day integer not null default 1 check(per_day between 1 and 24),
 times text[] not null default '{18:00}',
 start_date date not null,
 paused boolean not null default false,
 created_by uuid,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

alter table public.social_posts add column if not exists batch_id uuid references public.social_batches(id) on delete set null;
-- Mismo vídeo en varias redes: comparten group_id.
alter table public.social_posts add column if not exists group_id uuid;
alter table public.social_posts add column if not exists title text;
-- Huella SHA-256 del archivo para detectar duplicados.
alter table public.social_posts add column if not exists file_hash text;
alter table public.social_posts add column if not exists priority boolean not null default false;
-- panel = publicado desde DelDeporte; imported = publicado fuera y vinculado después.
alter table public.social_posts add column if not exists origin text not null default 'panel';
alter table public.social_posts add column if not exists duration_s numeric;
create index if not exists social_posts_batch on public.social_posts(batch_id, scheduled_at);
create index if not exists social_posts_hash on public.social_posts(file_hash) where file_hash is not null;
-- Evita vincular dos veces la misma publicación (si ya hubiera duplicados, se omite sin fallar).
do $$ begin
  create unique index if not exists social_posts_media_unique on public.social_posts(platform, media_id) where media_id is not null;
exception when unique_violation then raise notice 'social_posts_media_unique omitido: hay duplicados';
end $$;

-- Métricas extra de cada lectura (las que cada red ofrece; null = no disponible).
alter table public.social_metric_snapshots add column if not exists avg_watch_ms bigint;
alter table public.social_metric_snapshots add column if not exists total_watch_ms bigint;
alter table public.social_metric_snapshots add column if not exists interactions bigint;

-- Lecturas diarias de las cuentas (seguidores, publicaciones, me gusta totales).
create table if not exists public.social_account_snapshots(
 platform text not null check(platform in ('instagram','tiktok')),
 at timestamptz not null default now(),
 followers bigint,
 following bigint,
 media_count bigint,
 likes_total bigint,
 extra jsonb not null default '{}',
 primary key(platform, at)
);

-- Fecha base de cada corresponsal para medir el antes y el después.
create table if not exists public.social_baselines(
 bureau text primary key references public.bureaus(slug) on delete cascade,
 starts_on date not null,
 note text,
 followers jsonb not null default '{}',
 updated_by uuid,
 updated_at timestamptz not null default now()
);

alter table public.social_batches enable row level security;
alter table public.social_account_snapshots enable row level security;
alter table public.social_baselines enable row level security;
revoke all on public.social_batches, public.social_account_snapshots, public.social_baselines from public, anon, authenticated;
grant select, insert, update, delete on public.social_batches, public.social_account_snapshots, public.social_baselines to service_role;

-- Reversión (solo si hiciera falta; borra lo añadido aquí):
-- drop index if exists social_posts_media_unique, social_posts_hash, social_posts_batch;
-- alter table public.social_posts drop column if exists batch_id, drop column if exists group_id,
--   drop column if exists title, drop column if exists file_hash, drop column if exists priority,
--   drop column if exists origin, drop column if exists duration_s;
-- alter table public.social_metric_snapshots drop column if exists avg_watch_ms,
--   drop column if exists total_watch_ms, drop column if exists interactions;
-- drop table if exists public.social_baselines, public.social_account_snapshots, public.social_batches;
