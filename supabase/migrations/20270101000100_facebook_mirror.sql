-- Espejo en Facebook: cada reel o historia en vídeo publicado en Instagram desde
-- el panel se publica también en la página de Facebook. Tabla solo de servidor.
-- Reversible: drop table public.facebook_posts;
create table if not exists public.facebook_posts(
  id uuid primary key default gen_random_uuid(),
  source_post uuid not null unique references public.social_posts(id) on delete cascade,
  kind text not null check (kind in ('reel','story')),
  page_id text not null,
  status text not null default 'pending' check (status in ('pending','publishing','published','failed')),
  attempts int not null default 0,
  next_at timestamptz not null default now(),
  video_id text,
  post_id text,
  permalink text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
create index if not exists facebook_posts_due on public.facebook_posts(status, next_at);
alter table public.facebook_posts enable row level security;
revoke all on public.facebook_posts from anon, authenticated;
grant all on public.facebook_posts to service_role;
