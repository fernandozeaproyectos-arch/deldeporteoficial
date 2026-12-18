-- Estadísticas de corresponsales. Solo el servidor lee y escribe estas tablas.
-- article_views: contador anónimo diario (sin cookies ni datos personales) de las
-- piezas originales de corresponsales publicadas.
create table public.article_views(
 article uuid not null references public.articles(id) on delete cascade,
 day date not null,
 views integer not null default 0 check(views>=0),
 primary key(article,day)
);
create index article_views_day on public.article_views(day);

-- social_stats: última lectura de las métricas de cada publicación en redes,
-- cacheada para no consultar la API de Meta en cada visita al panel.
create table public.social_stats(
 article uuid not null references public.articles(id) on delete cascade,
 platform text not null check(platform in ('instagram','tiktok')),
 media_id text not null,
 permalink text,
 views bigint, reach bigint, likes bigint, comments bigint, shares bigint, saved bigint,
 error text,
 fetched_at timestamptz not null default now(),
 primary key(article,platform)
);

alter table public.article_views enable row level security;
alter table public.social_stats enable row level security;
revoke all on public.article_views,public.social_stats from public,anon,authenticated;
grant select,insert,update,delete on public.article_views,public.social_stats to service_role;
grant select on public.ig_posts to service_role;

-- Suma una vista solo a piezas de corresponsal publicadas; cualquier otro id se ignora.
create function public.count_story_view(item uuid) returns void
language sql security definer set search_path='' as $$
 insert into public.article_views(article,day,views)
 select a.id,(now() at time zone 'Europe/Madrid')::date,1 from public.articles a
 where a.id=item and a.status='published' and a.is_original and a.content_origin='correspondent'
 and a.published_at<=now()
 on conflict(article,day) do update set views=public.article_views.views+1;
$$;
revoke all on function public.count_story_view(uuid) from public,anon,authenticated;
grant execute on function public.count_story_view(uuid) to service_role;
