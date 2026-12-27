-- PENDIENTE: no aplicada. Requiere autorización expresa antes de ejecutarse en producción.
-- Traducciones de noticias. Sólo texto: foto, fecha, autor, fuente y relaciones siguen en public.articles.
-- No modifica ninguna tabla, noticia ni permiso existente.
begin;
create table if not exists public.article_translations (
  article_id uuid not null references public.articles(id) on delete cascade,
  lang text not null check (lang in ('en', 'pt')),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 5 and 160),
  title text not null check (length(title) between 5 and 300),
  excerpt text not null default '',
  content text not null check (length(content) >= 10),
  seo_title text,
  seo_description text,
  image_caption text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  method text not null check (method in ('human', 'claude-code')),
  -- Huella del original al traducir: si deja de coincidir, la traducción quedó desactualizada.
  source_hash text not null,
  editor_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  primary key (article_id, lang),
  unique (lang, slug)
);
-- Sin políticas ni permisos públicos: sólo el servidor lee y escribe, tras comprobar el rol.
alter table public.article_translations enable row level security;
revoke all on public.article_translations from public, anon, authenticated;
grant select, insert, update, delete on public.article_translations to service_role;
commit;

-- Reversión (el sitio sigue funcionando en español sin la tabla):
-- drop table if exists public.article_translations;
