-- Vídeos de redes asignados a un corresponsal y evolución de sus cifras.
alter table public.social_posts add column if not exists bureau text references public.bureaus(slug) on delete set null;
alter table public.social_posts add column if not exists thumb text;
create index if not exists social_posts_bureau on public.social_posts(bureau, published_at desc);

create table if not exists public.social_metric_snapshots(
 platform text not null check(platform in ('instagram','tiktok')),
 media_id text not null,
 at timestamptz not null default now(),
 views bigint, reach bigint, likes bigint, comments bigint, shares bigint, saves bigint,
 primary key(platform, media_id, at)
);
alter table public.social_metric_snapshots enable row level security;
revoke all on public.social_metric_snapshots from public, anon, authenticated;
grant select, insert, delete on public.social_metric_snapshots to service_role;
