-- Fototeca: fotos con derechos que aporta la redacción para las piezas gráficas (redes y web).
-- Solo el servidor la lee y escribe (clave de servicio); sin políticas públicas.
-- Para deshacer: drop table public.photo_library;
create table if not exists public.photo_library (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('jugador','estadio')),
  subject text not null check (length(subject) between 2 and 80),
  club text not null check (length(club) between 2 and 80),
  path text not null,
  credit text not null check (length(credit) between 2 and 120),
  rights text not null check (rights in ('propia','agencia','club','libre')),
  uploaded_by uuid references auth.users(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists photo_library_club_idx on public.photo_library (lower(club)) where active;
alter table public.photo_library enable row level security;
