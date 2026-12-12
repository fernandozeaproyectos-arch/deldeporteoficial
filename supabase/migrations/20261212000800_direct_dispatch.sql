create or replace function public.quick_dispatch(payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare
 staff boolean:=app_private.editorial_access('{admin,editor}');
 actor uuid:=auth.uid();
 person public.bureaus;
 item uuid:=(payload->>'item')::uuid;
 pid text:=nullif(payload->>'project','');
 fmt text:=payload->>'kind';
 mode text:=payload->>'mode';
 direct boolean:=coalesce(mode='direct',false);
 headline text:=btrim(coalesce(payload->>'title',''));
 summary text:=btrim(coalesce(payload->>'description',''));
 link text:=nullif(payload->>'url','');
 asset_id uuid:=(payload->>'asset')::uuid;
 poster_id uuid:=(payload->>'poster')::uuid;
 status_name public.article_status;
 start_time timestamptz:=(payload->>'begins')::timestamptz;
 stop_time timestamptz:=(payload->>'ends')::timestamptz;
 live_state text:=payload->>'stream';
 cover_url text;
 prev public.articles;
begin
 if direct then
   if staff or not app_private.editorial_access('{contributor}') then raise exception 'Forbidden'; end if;
   mode:='publish';
 end if;
 if not (staff or app_private.editorial_access('{contributor}')) or mode is null or mode not in ('draft','review','publish')
 or (mode='publish' and not staff and not direct) then raise exception 'Forbidden'; end if;
 select * into strict person from public.bureaus where slug=payload->>'bureau' and (staff or account=actor);
 if pid is not null and not exists(select from public.bureau_series where slug=pid and bureau=person.slug) then raise exception 'Invalid project'; end if;
 if direct and (not person.visible or (pid is not null and not exists(
   select from public.bureau_series where slug=pid and bureau=person.slug and visible))) then raise exception 'Private profile'; end if;
 if fmt not in ('Vídeo','Fotografía','Artículo','Directo') or fmt is null then raise exception 'Invalid format'; end if;
 if fmt='Artículo' and headline='' and summary='' and btrim(coalesce(payload->>'body',''))='' and link is null and poster_id is null then raise exception 'Empty article'; end if;
 if headline='' then headline:=coalesce(nullif(left(summary,100),''),nullif(left(btrim(payload->>'body'),100),''),case when fmt='Vídeo' and payload->>'topic' in ('Short','Entrevista') then payload->>'topic' else fmt end||' · '||person.name); end if;
 if summary='' then summary:=coalesce(nullif(left(btrim(payload->>'body'),300),''),headline); end if;
 if length(headline)>220 or length(summary)>500
 or coalesce(length(payload->>'body'),0)>100000 then raise exception 'Invalid text'; end if;
 if item is not null then
 select * into strict prev from public.articles where id=item and is_original and content_origin='correspondent' and
 ((status='draft' and approved_at is null) or (direct and status in ('published','review')))
  and (staff or author_id=actor) and updated_at=(payload->>'version')::timestamptz for update;
 if not exists(select from public.bureau_stories where article=item and bureau=person.slug) then raise exception 'Author mismatch'; end if;
 else item:=gen_random_uuid(); end if;
 if fmt='Directo' then
 if start_time is null or stop_time is null or stop_time<=start_time or live_state is null or link is null or
 link !~ '^https://www\.(youtube\.com/watch\?v=[a-zA-Z0-9_-]{11}|tiktok\.com/@[a-zA-Z0-9._]+/live)$'
 then raise exception 'Invalid live'; end if;
 else live_state:=null;start_time:=null;stop_time:=null;end if;
 if fmt='Vídeo' and asset_id is null and link is null then raise exception 'Missing video';end if;
 if fmt='Fotografía' and poster_id is null then raise exception 'Missing photo';end if;
 if link is not null and link !~ '^https://www\.(youtube\.com/(watch\?v=|shorts/)[a-zA-Z0-9_-]{11}|tiktok\.com/@[a-zA-Z0-9._]+/(video/[0-9]+|live)|instagram\.com/reel/[a-zA-Z0-9_-]+/)$' then raise exception 'Invalid URL'; end if;
 if asset_id is not null then
 if fmt<>'Vídeo' or link is not null then raise exception 'Invalid video';end if;
 perform 1 from public.dispatch_files where id=asset_id and mime like 'video/%' and ((owner_id=actor and article is null) or article=item) for update;
 if not found then raise exception 'Forbidden file';end if;
 link:='/api/public/media/'||asset_id;
 end if;
 if poster_id is not null then
 perform 1 from public.dispatch_files where id=poster_id and mime='image/jpeg' and ((owner_id=actor and article is null) or article=item) for update;
 if not found then raise exception 'Forbidden poster';end if;
 cover_url:='/api/public/media/'||poster_id;
 end if;
 status_name:=case mode when 'publish' then 'published' when 'review' then 'review' else 'draft' end;
 if prev.id is null then
 insert into public.articles(id,title,slug,category,status,author_id,author,created_by,content_origin,is_original,excerpt,content)
 values(item,headline,'original-'||item,(payload->>'category')::public.article_category,'draft',person.account,person.name,actor,'correspondent',true,summary,summary);
 end if;
 update public.articles set title=headline,excerpt=summary,content=coalesce(nullif(payload->>'body',''),summary),
 category=(payload->>'category')::public.article_category,status=status_name,video_url=link,image_url=cover_url,
 image_status=case when cover_url is not null then 'stored' end,
 article_type=(case fmt when 'Vídeo' then 'video' when 'Fotografía' then 'galeria' when 'Directo' then 'noticia' else 'noticia' end)::public.article_type,
 editor_id=case when staff then actor else editor_id end,approved_by=case when mode='publish' then actor end,
 approved_at=case when mode='publish' then now() end,published_at=case when prev.status='published' then prev.published_at else now() end where id=item;
 update public.dispatch_files set article=item where id in (asset_id,poster_id);
 insert into public.bureau_stories(article,bureau,series,kind,topic,recorded,asset,poster,stream,begins,ends_at,confirmed)
 values(item,person.slug,pid,fmt,left(payload->>'topic',120),(payload->>'recorded')::date,asset_id,poster_id,live_state,start_time,stop_time,
 coalesce(mode='publish' and live_state='En vivo' and (payload->>'confirmed')::boolean and now() between start_time and stop_time,false))
 on conflict(article) do update set series=excluded.series,kind=excluded.kind,topic=excluded.topic,recorded=excluded.recorded,asset=excluded.asset,
 poster=excluded.poster,stream=excluded.stream,begins=excluded.begins,ends_at=excluded.ends_at,confirmed=excluded.confirmed;
 return item;
end $$;


-- A removal is reversible by administration only. No destruction of the original.
create or replace function public.withdraw_dispatch(item uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not app_private.editorial_access('{admin}') then raise exception 'Forbidden'; end if;
 update public.articles set status='archived',editor_id=auth.uid(),featured=false
 where id=item and status='published' and content_origin='correspondent' and is_original;
 if not found then raise exception 'Not published'; end if;
 update public.bureau_stories set confirmed=false where article=item;
end $$;
revoke all on function public.withdraw_dispatch(uuid) from public,anon;
grant execute on function public.withdraw_dispatch(uuid) to authenticated;
