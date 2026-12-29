-- Piezas de Analytics publicadas en Instagram («Duelo» y «Ficha del equipo»).
-- Sirve para no repetir piezas y para que la imagen se genere desde aquí.
-- Solo el servidor lee y escribe. Para deshacer: drop table if exists public.ig_card_posts;

create table if not exists public.ig_card_posts(
 id uuid primary key default gen_random_uuid(),
 kind text not null check (kind in ('duelo','ficha')),
 card_key text not null unique,
 league_id integer not null,
 teams text[] not null default '{}',
 payload jsonb not null,
 caption text not null default '',
 status text not null default 'pending' check (status in ('pending','published','error')),
 error text,
 ig_media_id text,
 created_at timestamptz not null default now(),
 published_at timestamptz
);
create index if not exists ig_card_posts_created_idx on public.ig_card_posts(created_at desc);

alter table public.ig_card_posts enable row level security;
revoke all on public.ig_card_posts from public, anon, authenticated;
grant select, insert, update, delete on public.ig_card_posts to service_role;
