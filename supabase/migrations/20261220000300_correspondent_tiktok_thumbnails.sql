-- Extend trusted thumbnail attachment to canonical TikTok video provenance.
-- No changes to the correspondent publishing RPC or public media permissions.
create or replace function public.attach_correspondent_thumbnail(
  p_article uuid, p_video text, p_file uuid, p_owner uuid, p_source text
) returns boolean
language plpgsql security definer set search_path='' as $$
declare
  a public.articles;
  b public.bureau_stories;
  video_id text;
  provider text;
begin
  video_id := substring(p_video from '^https://www[.]youtube[.]com/(?:watch[?]v=|shorts/)([a-zA-Z0-9_-]{11})$');
  if video_id is not null then
    provider := 'YouTube';
  elsif p_video ~ '^https://www[.]tiktok[.]com/@[a-zA-Z0-9_.]+/video/[0-9]+$' then
    provider := 'TikTok';
  else return false;
  end if;
  if p_owner is null then return false; end if;
  if (p_file is null) <> (p_source is null) then return false; end if;
  if provider='YouTube' and p_source is not null and p_source not in (
    'https://i.ytimg.com/vi/' || video_id || '/maxresdefault.jpg',
    'https://i.ytimg.com/vi/' || video_id || '/hqdefault.jpg'
  ) then return false; end if;
  if provider='TikTok' and p_source is not null and p_source <> p_video then return false; end if;
  select * into a from public.articles
    where id=p_article and is_original and content_origin='correspondent'
      and article_type='video' and status in ('draft','review','scheduled','published')
      and video_url=p_video and image_url is null
    for update;
  if not found or coalesce(a.author_id,a.created_by) is distinct from p_owner then return false; end if;
  select * into b from public.bureau_stories
    where article=p_article and kind in ('Vídeo','Short') and stream is null and poster is null
    for update;
  if not found then return false; end if;

  -- A failed download only records the attempt for published rows so the retry
  -- queue can advance. Do not change drafts or write via the general service API.
  if p_file is null then
    if a.status='published' then
      update public.articles set image_checked_at=now() where id=p_article;
    end if;
    return false;
  end if;

  insert into public.dispatch_files(id,owner_id,mime,article)
    values(p_file,p_owner,'image/jpeg',p_article);
  update public.bureau_stories set poster=p_file where article=p_article;
  update public.articles set
    image_url='/api/public/media/' || p_file,
    image_status='stored',
    image_original_url=case when provider='TikTok' then '/api/public/media/' || p_file else p_source end,
    image_source_url=p_source,
    image_credit=coalesce(nullif(a.author,''),'Corresponsal') || ' / ' || provider,
    image_caption='Miniatura original del video.',
    image_checked_at=now(),
    image_rejection_reason=null
  where id=p_article;
  return true;
end $$;
revoke all on function public.attach_correspondent_thumbnail(uuid,text,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.attach_correspondent_thumbnail(uuid,text,uuid,uuid,text) to service_role;
