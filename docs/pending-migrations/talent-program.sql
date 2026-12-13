-- Pending review: do not apply automatically. Isolated talent program.
begin;
create table public.talent_settings (
 id integer primary key check(id=1),
 enabled boolean not null default false,
 headline text not null default 'Tu futuro en el periodismo deportivo comienza aquí.' check(length(headline) between 5 and 180),
 placements text[] not null default array['portada','articulo','quienes-somos','corresponsales','footer']::text[],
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
 area text not null check(length(area)<=100),
 sports text not null check(length(sports)<=200),
 availability text not null check(length(availability)<=100),
 modality text not null check(length(modality)<=100),
 portfolio text not null check(length(portfolio)<=500),
 motivation text not null check(length(motivation) between 20 and 2000),
 origin text not null check(length(origin)<=40),
 consent boolean not null check(consent),
 status text not null default 'nueva' check(status in ('nueva','revision','entrevista','seleccionado','no_seleccionado','incorporado')),
 notes text not null default '' check(length(notes)<=4000)
);
create unique index talent_email_unique on public.talent_applications(lower(email));
alter table public.talent_settings enable row level security;
alter table public.talent_applications enable row level security;
revoke all on public.talent_settings, public.talent_applications from public, anon, authenticated;
grant select on public.talent_settings to anon, authenticated;
grant select,insert,update,delete on public.talent_settings, public.talent_applications to service_role;
create policy talent_settings_public on public.talent_settings for select to anon,authenticated using (true);
-- All candidate operations go through authenticated server functions or the validated public submission endpoint.
commit;
