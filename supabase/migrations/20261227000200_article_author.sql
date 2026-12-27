-- Firma de las noticias: Redacción DelDeporte por defecto y editable por administración y edición.
-- No modifica ninguna noticia existente.
begin;
alter table public.articles alter column author set default 'Redacción DelDeporte';

-- Una noticia puede no tener cuenta vinculada: aquí sólo cambia la firma visible.
alter table app_private.author_changes alter column next_author drop not null;

create or replace function public.set_article_author(p_id uuid, p_author text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  prior public.articles%rowtype;
  signature text := trim(regexp_replace(coalesce(p_author, ''), '\s+', ' ', 'g'));
begin
  if not app_private.editorial_access('{admin,editor}') then raise exception 'Forbidden'; end if;
  if length(signature) not between 2 and 120 then raise exception 'Invalid author'; end if;
  select * into strict prior from public.articles where id = p_id for update;
  if prior.author = signature then return signature; end if;
  -- El contenido original de un corresponsal conserva su firma.
  if prior.is_original then raise exception 'Protected original'; end if;
  insert into app_private.author_changes(article_id, previous_author, next_author, previous_signature, next_signature, actor, reason)
  values (p_id, prior.author_id, prior.author_id, prior.author, signature, auth.uid(), 'Cambio de firma desde el panel');
  -- Una noticia sin origen que una persona firma deja de tratarse como automática.
  update public.articles set author = signature, content_origin = coalesce(content_origin, 'newsroom'), editor_id = auth.uid()
  where id = p_id;
  return signature;
end $$;
revoke all on function public.set_article_author(uuid, text) from public, anon, service_role;
grant execute on function public.set_article_author(uuid, text) to authenticated;
commit;

-- Reversión:
-- drop function if exists public.set_article_author(uuid, text);
-- alter table public.articles alter column author set default 'Steven Cudriz';
