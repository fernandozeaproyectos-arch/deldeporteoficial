-- Centro de redes sociales de DelDeporte (Instagram y TikTok).
-- Todas las tablas son solo de servidor: el panel las usa a través de funciones
-- de servidor que comprueban el rol, nunca desde el navegador.

-- Cuentas conectadas por OAuth. El token de Instagram sigue guardándose también
-- en app_secrets (ig_access_token) para que la publicación existente lo use.
create table public.social_accounts(
 platform text primary key check(platform in ('instagram','tiktok')),
 account_id text not null,
 username text,
 display_name text,
 avatar_url text,
 access_token text not null,
 refresh_token text,
 expires_at timestamptz,
 refresh_expires_at timestamptz,
 scopes text[] not null default '{}',
 connected_by uuid,
 connected_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

-- Estado anti-CSRF del flujo OAuth: un solo uso, caduca a los 10 minutos.
create table public.social_oauth_states(
 state text primary key,
 platform text not null check(platform in ('instagram','tiktok')),
 user_id uuid not null,
 redirect_uri text not null,
 created_at timestamptz not null default now()
);

-- Cola de publicaciones. Un proceso programado (y el propio panel) avanza cada
-- fila por pasos cortos: scheduled -> publishing -> processing -> published.
create table public.social_posts(
 id uuid primary key default gen_random_uuid(),
 platform text not null check(platform in ('instagram','tiktok')),
 kind text not null check(kind in ('reel','story','image','carousel','tiktok_video','tiktok_photo')),
 caption text not null default '',
 media jsonb not null default '[]',
 options jsonb not null default '{}',
 status text not null default 'scheduled'
  check(status in ('scheduled','publishing','processing','published','failed','cancelled')),
 scheduled_at timestamptz not null default now(),
 progress jsonb not null default '{}',
 external_id text,
 media_id text,
 permalink text,
 error text,
 attempts integer not null default 0,
 locked_until timestamptz,
 article_id uuid references public.articles(id) on delete set null,
 created_by uuid,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 published_at timestamptz
);
create index social_posts_due on public.social_posts(status,scheduled_at);
create index social_posts_recent on public.social_posts(created_at desc);

-- Caché de métricas de cada publicación de las cuentas propias (10 minutos).
create table public.social_media_stats(
 platform text not null check(platform in ('instagram','tiktok')),
 media_id text not null,
 metrics jsonb not null default '{}',
 fetched_at timestamptz not null default now(),
 primary key(platform,media_id)
);

alter table public.social_accounts enable row level security;
alter table public.social_oauth_states enable row level security;
alter table public.social_posts enable row level security;
alter table public.social_media_stats enable row level security;
revoke all on public.social_accounts,public.social_oauth_states,public.social_posts,public.social_media_stats
 from public,anon,authenticated;
grant select,insert,update,delete on public.social_accounts,public.social_oauth_states,public.social_posts,public.social_media_stats
 to service_role;

-- Archivos subidos desde el panel para publicar (privados; se entregan a
-- Instagram/TikTok con enlaces firmados de corta duración).
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('social-media','social-media',false,2000000000,
 array['video/mp4','video/quicktime','image/jpeg','image/webp'])
on conflict(id) do nothing;
-- Igual que dispatch-media: nadie lee ni escribe este bucket con claves públicas
-- ni de sesión; solo el servidor (service_role) y las cargas firmadas.
create policy social_media_private on storage.objects as restrictive for all to anon,authenticated
 using(bucket_id<>'social-media') with check(bucket_id<>'social-media');
