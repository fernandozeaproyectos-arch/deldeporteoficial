-- Pending review: do not apply automatically. Isolated talent program.
begin;
create table public.talent_settings (
 id integer primary key check(id=1),
 enabled boolean not null default false,
 headline text not null default 'Tu futuro en el periodismo deportivo comienza aquí.' check(length(headline) between 5 and 180),
 placements text[] not null default array['portada','articulo','quienes-somos','corresponsales','footer']::text[] check(placements <@ array['portada','articulo','quienes-somos','corresponsales','footer']::text[]),
 closes_on date
);
insert into public.talent_settings(id) values(1);
create table public.talent_applications (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 name text not null check(length(name) between 2 and 120),
 email text not null check(length(email) between 5 and 254),
 phone text not null check(length(phone)<=40),
 country text not null check(length(country) between 2 and 100),
 city text not null check(length(city) between 2 and 100),
 university text not null check(length(university)<=160),
 career text not null check(length(career)<=160),
 academic text not null check(length(academic)<=100),
 area text not null check(area in ('Periodismo','Comunicación','Fotografía','Audiovisual','Mercadotecnia','Diseño','Gestión deportiva','Corresponsal','Otra')),
 sports text not null check(length(sports)<=200),
 availability text not null check(length(availability)<=100),
 modality text not null check(modality in ('Remota','Presencial','Híbrida')),
 portfolio text not null check(length(portfolio)<=500),
 motivation text not null check(length(motivation) between 20 and 2000),
 origin text not null check(origin in ('directo','portada','articulo','quienes-somos','corresponsales','footer')),
 consent boolean not null check(consent),
 status text not null default 'nueva' check(status in ('nueva','revision','entrevista','seleccionado','no_seleccionado','incorporado')),
 notes text not null default '' check(length(notes)<=4000)
);
create unique index talent_email_unique on public.talent_applications(lower(email));
create index talent_recent on public.talent_applications(created_at);
create table public.talent_attempts (
 proof text primary key check(proof ~ '^[a-f0-9]{64}$'),
 client_hash text not null check(client_hash ~ '^[a-f0-9]{64}$'),
 attempted_at timestamptz not null default now()
);
alter table public.talent_attempts enable row level security;
revoke all on public.talent_attempts from public,anon,authenticated;
grant select,insert,delete on public.talent_attempts to service_role;
alter table public.talent_settings enable row level security;
alter table public.talent_applications enable row level security;
revoke all on public.talent_settings, public.talent_applications from public, anon, authenticated;
grant select on public.talent_settings to anon, authenticated;
grant select,insert,update,delete on public.talent_settings, public.talent_applications to service_role;
create policy talent_settings_public on public.talent_settings for select to anon,authenticated using (true);
-- All candidate operations go through authenticated server functions or the validated public submission endpoint.
-- Atomic submission ceiling; prevents unbounded inserts even under concurrent requests.
create function public.submit_talent_application(payload jsonb) returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
 perform pg_advisory_xact_lock(8472027);
 if not exists(select 1 from public.talent_settings where id=1 and enabled and (closes_on is null or closes_on >= (now() at time zone 'UTC')::date)) then
   return false;
 end if;
 delete from public.talent_attempts where attempted_at <= now()-interval '1 hour';
 if exists(select 1 from public.talent_attempts where proof=payload->>'proof') then return false; end if;
 if (select count(*) from public.talent_attempts where client_hash=payload->>'client_hash') >= 3 then return false; end if;
 if (select count(*) from public.talent_applications where created_at >= now()-interval '1 hour') >= 60 then return false; end if;
 insert into public.talent_attempts(proof,client_hash) values(payload->>'proof',payload->>'client_hash');
 if exists(select 1 from public.talent_applications where lower(email)=lower(payload->>'email')) then return true; end if;
 insert into public.talent_applications(name,email,phone,country,city,university,career,academic,area,sports,availability,modality,portfolio,motivation,origin,consent)
 select x.name,x.email,x.phone,x.country,x.city,x.university,x.career,x.academic,x.area,x.sports,x.availability,x.modality,x.portfolio,x.motivation,x.origin,x.consent
 from jsonb_to_record(payload) as x(name text,email text,phone text,country text,city text,university text,career text,academic text,area text,sports text,availability text,modality text,portfolio text,motivation text,origin text,consent boolean);
 return true;
end; $$;
revoke all on function public.submit_talent_application(jsonb) from public,anon,authenticated;
grant execute on function public.submit_talent_application(jsonb) to service_role;
commit;
