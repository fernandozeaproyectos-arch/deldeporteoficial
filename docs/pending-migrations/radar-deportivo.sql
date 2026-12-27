-- Radar Deportivo, fase 1. NO aplicada: requiere autorización del propietario.
-- Solo crea objetos nuevos (radar_*). No modifica ni borra ninguna tabla existente.
-- Todo es de servidor: ni visitantes ni sesiones leen o escriben estas tablas.

create table if not exists public.radar_channels(
 id uuid primary key default gen_random_uuid(),
 channel_id text not null unique check(channel_id ~ '^UC[A-Za-z0-9_-]{22}$'),
 handle text,
 title text not null,
 thumb text,
 uploads text not null,
 kind text not null default 'medio' check(kind in ('medio','club','competicion','creador')),
 sport text not null default 'futbol'
  check(sport in ('futbol','formula-1','nba','tenis','nfl','motogp','otros-deportes')),
 lang text not null default 'es' check(lang in ('es','en','otro')),
 status text not null default 'pending' check(status in ('pending','active','paused','blocked')),
 auto_publish boolean not null default false,
 priority smallint not null default 3 check(priority between 1 and 5),
 daily_limit smallint not null default 3 check(daily_limit between 1 and 20),
 shorts boolean not null default true,
 exclude text[] not null default '{}',
 identity_note text,
 verified_at timestamptz,
 verified_by uuid,
 last_checked_at timestamptz,
 next_check_at timestamptz not null default now(),
 last_video_at timestamptz,
 last_error text,
 fetched_at timestamptz not null default now(),
 created_by uuid,
 created_at timestamptz not null default now(),
 -- Ninguna fuente funciona, ni publica sola, sin que una persona confirme quién es.
 constraint radar_channel_identity check(verified_at is not null or (status in ('pending','blocked') and not auto_publish))
);

create table if not exists public.radar_videos(
 video_id text primary key check(video_id ~ '^[A-Za-z0-9_-]{11}$'),
 channel uuid not null references public.radar_channels(id) on delete cascade,
 title text,
 thumb text,
 published_at timestamptz not null,
 duration_s integer,
 kind text not null default 'video' check(kind in ('video','short','live','upcoming')),
 starts_at timestamptz,
 sport text not null
  check(sport in ('futbol','formula-1','nba','tenis','nfl','motogp','otros-deportes')),
 competition text,
 topic text not null default 'noticias',
 lang text,
 restricted boolean not null default false,
 status text not null default 'pending' check(status in ('pending','published','rejected','withdrawn')),
 decided_by uuid,
 decided_at timestamptz,
 locked boolean not null default false,
 featured_until timestamptz,
 available boolean not null default true,
 fetched_at timestamptz not null default now(),
 created_at timestamptz not null default now(),
 constraint radar_video_gone check(available or (title is null and thumb is null))
);
create index if not exists radar_videos_feed on public.radar_videos(status,available,published_at desc);
create index if not exists radar_videos_channel on public.radar_videos(channel,published_at desc);
create index if not exists radar_videos_refresh on public.radar_videos(fetched_at) where available;

-- Interacciones propias de DelDeporte, siempre sumadas: sin IP, cookie ni usuario.
create table if not exists public.radar_stats(
 day date not null,
 item text not null,
 line text not null check(line in ('originals','radar','creadores')),
 channel uuid references public.radar_channels(id) on delete set null,
 sport text not null,
 surface text not null check(surface in ('radar','videos')),
 device text not null check(device in ('movil','tablet','escritorio')),
 country text not null default 'XX' check(country ~ '^[A-Z0-9]{2}$'),
 impressions integer not null default 0,
 clicks integer not null default 0,
 primary key(day,item,line,sport,surface,device,country)
);

-- Consumo de la API por día del proveedor (medianoche del Pacífico).
create table if not exists public.radar_quota(
 day date primary key,
 units integer not null default 0,
 runs integer not null default 0
);

create table if not exists public.radar_settings(
 id boolean primary key default true check(id),
 enabled boolean not null default false,
 unit_cap integer not null default 2000 check(unit_cap between 0 and 9000),
 exclude text[] not null default '{}',
 lease_until timestamptz,
 last_run_at timestamptz,
 last_result text,
 last_error text
);
insert into public.radar_settings(id) values(true) on conflict(id) do nothing;

alter table public.radar_channels enable row level security;
alter table public.radar_videos enable row level security;
alter table public.radar_stats enable row level security;
alter table public.radar_quota enable row level security;
alter table public.radar_settings enable row level security;
revoke all on public.radar_channels,public.radar_videos,public.radar_stats,public.radar_quota,public.radar_settings
 from public,anon,authenticated;
grant select,insert,update,delete on public.radar_channels,public.radar_videos,public.radar_stats,public.radar_quota,public.radar_settings
 to service_role;

-- Un solo proceso a la vez.
create or replace function public.radar_lease(_force boolean default false) returns boolean
language sql set search_path='' as $$
 with got as (update public.radar_settings set lease_until=now()+interval '4 minutes', last_run_at=now()
  where id and (enabled or _force) and (lease_until is null or lease_until<now()) returning 1)
 select exists(select 1 from got);
$$;

-- Reserva unidades antes de cada llamada; nunca supera el tope diario.
create or replace function public.radar_reserve(_units integer) returns boolean
language plpgsql set search_path='' as $$
declare d date:=(now() at time zone 'America/Los_Angeles')::date; cap integer; ok integer;
begin
 if _units<1 then return false; end if;
 select unit_cap into cap from public.radar_settings where id;
 insert into public.radar_quota(day) values(d) on conflict(day) do nothing;
 update public.radar_quota set units=units+_units where day=d and units+_units<=cap returning units into ok;
 return ok is not null;
end $$;

-- Suma impresiones y clics solo de tarjetas que existen y están publicadas.
create or replace function public.radar_count(_events jsonb,_surface text,_device text,_country text) returns void
language plpgsql set search_path='' as $$
begin
 if jsonb_typeof(_events)<>'array' or jsonb_array_length(_events)>60 then raise exception 'invalid'; end if;
 insert into public.radar_stats as s(day,item,line,channel,sport,surface,device,country,impressions,clicks)
 select (now() at time zone 'America/Mexico_City')::date,x.item,x.line,x.channel,x.sport,_surface,_device,_country,
  least(count(*) filter(where not x.click),1)::int, least(count(*) filter(where x.click),1)::int
 from (
  select v.video_id item, case when c.kind='creador' then 'creadores' else 'radar' end line,
   c.id channel, v.sport, coalesce((e->>'click')::boolean,false) click
  from jsonb_array_elements(_events) e
  join public.radar_videos v on v.video_id=e->>'item' and v.status='published' and v.available
  join public.radar_channels c on c.id=v.channel
  union all
  select a.id::text,'originals',null::uuid,a.category::text,coalesce((e->>'click')::boolean,false)
  from jsonb_array_elements(_events) e
  join public.articles a on a.id::text=e->>'item' and a.status::text='published'
 ) x group by x.item,x.line,x.channel,x.sport
 on conflict(day,item,line,sport,surface,device,country)
 do update set impressions=s.impressions+excluded.impressions, clicks=s.clicks+excluded.clicks;
end $$;

-- YouTube permite conservar estos datos 30 días como máximo. A los 29 se borran los
-- videos sin actualizar y sus contadores pierden el identificador del video.
create or replace function public.radar_purge() returns integer
language plpgsql set search_path='' as $$
declare n integer;
begin
 delete from public.radar_videos where fetched_at<now()-interval '29 days'
  or (published_at<now()-interval '29 days' and (featured_until is null or featured_until<now()));
 get diagnostics n=row_count;
 with old as (
  delete from public.radar_stats s where line<>'originals' and item<>'' and day<current_date-29
   and not exists(select 1 from public.radar_videos v where v.video_id=s.item) returning *)
 insert into public.radar_stats as t(day,item,line,channel,sport,surface,device,country,impressions,clicks)
 select day,'',line,null,sport,surface,device,country,sum(impressions)::int,sum(clicks)::int
 from old group by day,line,sport,surface,device,country
 on conflict(day,item,line,sport,surface,device,country)
 do update set impressions=t.impressions+excluded.impressions, clicks=t.clicks+excluded.clicks;
 -- Una fuente que lleva 29 días sin actualizarse conserva su identificador y sus ajustes,
 -- pero no los datos de YouTube, y se detiene hasta que alguien la revise.
 update public.radar_channels set title='Canal sin actualizar',handle=null,thumb=null,
  status=case when status='active' then 'paused' else status end
  where fetched_at<now()-interval '29 days' and (thumb is not null or handle is not null or title<>'Canal sin actualizar');
 return n;
end $$;

revoke all on function public.radar_lease(boolean),public.radar_reserve(integer),
 public.radar_count(jsonb,text,text,text),public.radar_purge() from public,anon,authenticated;
grant execute on function public.radar_lease(boolean),public.radar_reserve(integer),
 public.radar_count(jsonb,text,text,text),public.radar_purge() to service_role;
