-- NO APLICADA. Analytics 2.0, Fase 1: requiere la autorización expresa del propietario.
-- Probada en una base temporal con tests/analytics-provider-db.test.mjs.
-- Antes de aplicarla: respaldo, y revisar «Dependencias» en docs/api-sports-autorizacion.md.
begin;

-- 1. Procedencia y marcador de los 90 minutos. Lo anterior a esta migración queda como NULL:
--    puede venir de API-Sports o del respaldo de ESPN y no se puede afirmar cuál.
alter table public.football_fixtures
  add column if not exists source text check (source in ('api-sports', 'espn')),
  add column if not exists home_regulation integer check (home_regulation >= 0),
  add column if not exists away_regulation integer check (away_regulation >= 0),
  add column if not exists half_home integer check (half_home >= 0),
  add column if not exists half_away integer check (half_away >= 0);

-- 2. El navegador sólo puede leer lo que el portal muestra: resultados recientes y próximos partidos.
--    El historial completo queda para el servidor (service_role no pasa por RLS).
drop policy if exists "football_fixtures public read" on public.football_fixtures;
drop policy if exists "football_fixtures recent public read" on public.football_fixtures;
create policy "football_fixtures recent public read" on public.football_fixtures
  for select to anon, authenticated
  using (kickoff_at >= now() - interval '45 days' and kickoff_at <= now() + interval '15 days');

-- 3. Vigencia de cada proveedor. purge_due es la fecha límite del borrado.
create table if not exists public.data_providers (
  provider text primary key,
  authorised_on date not null,
  ended_on date,
  purge_due date generated always as (ended_on + 30) stored,
  notes text
);
insert into public.data_providers(provider, authorised_on, notes)
values ('api-sports', date '2026-12-21', 'Autorización por correo de support@api-sports.io; ver docs/api-sports-autorizacion.md')
on conflict (provider) do nothing;

-- 4. Constancia del borrado: sólo cifras, nunca los datos borrados.
create table if not exists public.data_purges (
  id bigint generated always as identity primary key,
  provider text not null references public.data_providers(provider),
  executed_at timestamptz not null default now(),
  deleted_rows bigint not null,
  remaining_rows bigint not null
);

-- 5. Agregados propios no reconstruibles. Sobreviven al borrado de los datos originales.
create table if not exists public.analytics_aggregates (
  league_id integer not null,
  season integer not null,
  kind text not null,
  as_of date not null,
  method_version text not null,
  matches integer not null check (matches > 0),
  payload jsonb not null,
  created_at timestamptz not null default now(),
  primary key (league_id, season, kind, as_of, method_version),
  -- Un agregado no puede llevar la lista de partidos de la que salió.
  constraint aggregates_without_matches check (
    not jsonb_path_exists(payload, '$.**.fixture_id') and not jsonb_path_exists(payload, '$.**.games')
  )
);

alter table public.data_providers enable row level security;
alter table public.data_purges enable row level security;
alter table public.analytics_aggregates enable row level security;
revoke all on public.data_providers, public.data_purges, public.analytics_aggregates from public, anon, authenticated;
grant select, insert, update on public.data_providers, public.analytics_aggregates to service_role;
grant select on public.data_purges to service_role;

-- 6. Borrado por fin de suscripción. Por defecto sólo cuenta; nunca actúa con la suscripción vigente.
--    Las filas sin procedencia conocida se tratan como del proveedor.
create or replace function public.purge_provider_data(_provider text, _dry_run boolean default true)
returns table (would_delete bigint, deleted bigint, remaining bigint, due date)
language plpgsql security definer set search_path = '' as $$
declare _ended date; _due date; _n bigint; _left bigint;
begin
  if _provider <> 'api-sports' then raise exception 'Proveedor sin procedimiento de borrado: %', _provider; end if;
  select p.ended_on, p.purge_due into _ended, _due from public.data_providers p where p.provider = _provider for update;
  if not found then raise exception 'Proveedor desconocido: %', _provider; end if;
  select count(*) into _n from public.football_fixtures f where f.source is distinct from 'espn';
  if _dry_run then return query select _n, 0::bigint, _n, _due; return; end if;
  if _ended is null or _ended > current_date then raise exception 'La suscripción sigue vigente: no se borra nada'; end if;
  delete from public.football_fixtures f where f.source is distinct from 'espn';
  select count(*) into _left from public.football_fixtures f where f.source is distinct from 'espn';
  insert into public.data_purges(provider, deleted_rows, remaining_rows) values (_provider, _n, _left);
  return query select _n, _n, _left, _due;
end $$;
revoke all on function public.purge_provider_data(text, boolean) from public, anon, authenticated;
grant execute on function public.purge_provider_data(text, boolean) to service_role;

commit;

-- Reversión (no toca los datos):
--   drop policy "football_fixtures recent public read" on public.football_fixtures;
--   create policy "football_fixtures public read" on public.football_fixtures for select using (true);
--   drop function public.purge_provider_data(text, boolean);
