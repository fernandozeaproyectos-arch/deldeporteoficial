-- PENDIENTE: no aplicada. Requiere autorización expresa antes de ejecutarse en producción.
-- Traducciones de noticias. Sólo texto: foto, fecha, autor, fuente y relaciones siguen en public.articles.
begin;
create table if not exists public.article_translations (
  article_id uuid not null references public.articles(id) on delete cascade,
  lang text not null check (lang in ('en', 'pt-BR')),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (length(title) between 5 and 300),
  excerpt text,
  body text not null check (length(body) >= 200),
  seo_title text,
  seo_description text,
  image_alt text,
  status text not null default 'draft' check (status in ('draft', 'review', 'published', 'error')),
  indexable boolean not null default false,
  method text not null check (method in ('human', 'claude-code', 'open-source')),
  -- Huella del original al traducir: si deja de coincidir, la traducción quedó desactualizada.
  source_hash text not null,
  error text,
  editor_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  primary key (article_id, lang),
  unique (lang, slug)
);
create index if not exists article_translations_listing on public.article_translations (lang, published_at desc) where status = 'published';

create or replace function public.article_source_hash(a public.articles) returns text
language sql stable set search_path = '' as $$
  select md5(concat_ws(E'\x1f', a.title, a.excerpt, a.content))
$$;

alter table public.article_translations enable row level security;
revoke all on public.article_translations from public, anon, authenticated;
grant select on public.article_translations to anon, authenticated;
-- Se lee sólo lo publicado de noticias publicadas; escribe únicamente el servidor tras comprobar el rol.
create policy article_translations_read on public.article_translations for select to anon, authenticated
  using (status = 'published' and exists (
    select 1 from public.articles a where a.id = article_id and a.status = 'published' and a.published_at <= now()));
grant select, insert, update, delete on public.article_translations to service_role;
commit;

-- Reversión:
-- drop table if exists public.article_translations;
-- drop function if exists public.article_source_hash(public.articles);
