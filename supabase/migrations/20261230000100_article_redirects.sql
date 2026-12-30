-- Redirecciones 301 de notas retiradas: /noticia/<from_slug> → to_path (de deldeporte.com).
-- Solo el servidor lee y escribe. Se puede ejecutar varias veces.
create table if not exists public.article_redirects(
 from_slug text primary key check (from_slug ~ '^[a-z0-9][a-z0-9-]{0,200}$'),
 to_path text not null check (to_path ~ '^/[^/]' and length(to_path) <= 400),
 reason text,
 created_by uuid,
 created_at timestamptz not null default now()
);
alter table public.article_redirects enable row level security;
revoke all on public.article_redirects from public, anon, authenticated;
grant select, insert, update, delete on public.article_redirects to service_role;

-- Reversión: drop table if exists public.article_redirects;
