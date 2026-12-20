-- Historias como selección editorial transversal: una publicación conserva su
-- disciplina (category) y, de forma opcional, recibe un tema de Historias.
-- NULL = no forma parte de la selección. Aditiva; no modifica filas existentes.
--
-- Reversión (sin pérdida de publicaciones):
--   drop trigger if exists story_theme_guard on public.articles;
--   drop function if exists app_private.guard_story_theme();
--   drop index if exists public.articles_story_theme_idx;
--   alter table public.articles drop column if exists story_theme;
alter table public.articles add column story_theme text;

alter table public.articles add constraint articles_story_theme_check check (
  story_theme is null or story_theme in
  ('leyendas','rivalidades','superacion','curiosidades','historia-deportiva','exclusivas'));

-- «Exclusivas» sólo admite contenido editorial original.
alter table public.articles add constraint articles_story_exclusive_check check (
  story_theme is distinct from 'exclusivas' or is_original);

create index articles_story_theme_idx on public.articles (published_at desc, id desc)
  where story_theme is not null and status = 'published';

-- Lectura pública del tema; no se amplía ningún otro permiso.
grant select (story_theme) on public.articles to anon, authenticated;

-- Sólo admin/editor (o el servidor) marcan o desmarcan. Una publicación con
-- avisos de calidad no puede seleccionarse y deja la selección si los recibe.
create function app_private.guard_story_theme() returns trigger
language plpgsql set search_path to '' as $$
declare changed boolean;
begin
  if tg_op = 'INSERT' then changed := new.story_theme is not null;
  else changed := new.story_theme is distinct from old.story_theme; end if;
  if changed and current_user in ('anon','authenticated')
     and not app_private.editorial_access('{admin,editor}') then
    raise exception 'Forbidden story selection' using errcode = '42501';
  end if;
  if new.story_theme is not null and (coalesce(new.needs_source_review, false)
     or coalesce(btrim(new.review_reason), '') <> '') then
    if changed then raise exception 'Story selection requires verified content'; end if;
    new.story_theme := null;
  end if;
  return new;
end $$;
revoke all on function app_private.guard_story_theme() from public, anon, authenticated;

create trigger story_theme_guard before insert or update on public.articles
  for each row execute function app_private.guard_story_theme();
