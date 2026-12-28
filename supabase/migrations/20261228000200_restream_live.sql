-- Directos de corresponsales emitidos con Restream (YouTube + TikTok a la vez).
-- La web detecta el directo en curso con la API de Restream y lo muestra.
-- Solo el servidor lee y escribe estas tablas: los tokens nunca llegan al navegador.

create table if not exists public.restream_connections(
 bureau text primary key references public.bureaus(slug) on delete cascade,
 access_token text not null,
 refresh_token text not null,
 expires_at timestamptz not null,
 username text,
 webchat_url text,
 connected_by uuid,
 checked_at timestamptz,
 updated_at timestamptz not null default now()
);

create table if not exists public.restream_oauth_states(
 state text primary key,
 bureau text not null references public.bureaus(slug) on delete cascade,
 user_id uuid not null,
 redirect_uri text not null,
 created_at timestamptz not null default now()
);

create table if not exists public.restream_lives(
 bureau text primary key references public.bureaus(slug) on delete cascade,
 event_id text not null,
 title text not null default '',
 youtube_url text,
 tiktok_url text,
 started_at timestamptz not null,
 ended_at timestamptz,
 updated_at timestamptz not null default now()
);

alter table public.restream_connections enable row level security;
alter table public.restream_oauth_states enable row level security;
alter table public.restream_lives enable row level security;
revoke all on public.restream_connections, public.restream_oauth_states, public.restream_lives from public, anon, authenticated;
grant select, insert, update, delete on public.restream_connections, public.restream_oauth_states, public.restream_lives to service_role;

-- Reversión:
-- drop table if exists public.restream_lives, public.restream_oauth_states, public.restream_connections;
-- delete from public.app_secrets where key in ('restream_client_id','restream_client_secret');
