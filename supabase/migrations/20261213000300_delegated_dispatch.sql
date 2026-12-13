create or replace function app_private.quick_dispatch(payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare
 delegated boolean:=coalesce(payload->>'delegated'='true',false) and app_private.editorial_access('{admin}');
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
 ((status='draft' and approved_at is null) or (direct and status in ('published','review')) or (delegated and status in ('published','review','scheduled')))
  and (staff or author_id=actor) and updated_at=(payload->>'version')::timestamptz for update;
 if not (delegated and prev.author_id is not null and prev.author_id=person.account and not exists(select from public.bureau_stories where article=item)) and not exists(select from public.bureau_stories where article=item and (bureau=person.slug or (delegated and bureau is null and prev.author_id=person.account))) then raise exception 'Author mismatch'; end if;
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
 if delegated and prev.id is not null and poster_id is null then cover_url:=prev.image_url;end if;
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


create function app_private.route_dispatch(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare
 p public.bureaus; g public.live_access; result uuid; yt text; expected text;
 src text:=payload->>'liveSource'; link text:=payload->>'url'; extra text:=nullif(payload->>'simulcast','');
 delegated boolean:=coalesce(payload->>'delegated'='true',false);
 staff boolean:=app_private.editorial_access('{admin,editor}');
begin

 if exists(select from public.bureau_stories where article=(payload->>'item')::uuid and kind='Directo') then
   raise exception 'Use live controls';
 end if;
 if payload->>'kind' is distinct from 'Directo' then
   if not staff and link ~ '/live$' then raise exception 'Use live controls'; end if;
   return app_private.quick_dispatch(payload);
 end if;
 select * into strict p from public.bureaus where slug=payload->>'bureau' and (staff or account=auth.uid()) for update;
 if not staff or delegated then
   select * into g from public.live_access where account=p.account and (enabled or delegated) for update;
   if not found then
     if not delegated then raise exception 'Forbidden';end if;
     g.minutes:=60;g.official_tt:=false;g.official_yt:=false;g.channel:='';
   end if;
   if payload->>'mode' is distinct from (case when delegated then 'publish' else 'direct' end) or payload->>'item' is not null or
     payload->>'confirmed' is distinct from 'true' or coalesce(btrim(payload->>'title'),'')='' or
     src is null or src not in ('tt','tt-team','yt','yt-team') then raise exception 'Forbidden';end if;
   if src='tt' and (p.tiktok !~ '^https://(www\.)?tiktok\.com/@[a-zA-Z0-9_.]+/?$' or link is distinct from
     replace(rtrim(p.tiktok,'/'),'https://tiktok.com/','https://www.tiktok.com/')||'/live' or link='https://www.tiktok.com/@deldeporte/live')
   then raise exception 'Wrong channel';end if;
   if src='tt-team' and (not g.official_tt or link is distinct from 'https://www.tiktok.com/@deldeporte/live') then raise exception 'Forbidden';end if;
   if src like 'yt%' and extra is not null then raise exception 'Invalid simulcast';end if;
   yt:=case when src like 'yt%' then link else extra end;
   if yt is not null then
     if src='yt-team' or (extra is not null and payload->>'teamMirror'='true') then
       if not g.official_yt then raise exception 'Forbidden'; end if;
       expected:=g.channel;
     else expected:=p.youtube;end if;
     if yt !~ '^https://www\.youtube\.com/watch\?v=[a-zA-Z0-9_-]{11}$' or expected='' or not exists(
       select from public.live_channels where video=yt and channel=rtrim(expected,'/') and checked>now()-interval '10 minutes'
     ) then raise exception 'Wrong channel';end if;
   end if;
   payload:=payload||jsonb_build_object('begins',now(),'ends',now()+make_interval(mins=>g.minutes),'stream','En vivo');
 else extra:=null;src:='staff';end if;
 if exists(select from public.bureau_stories b join public.articles a on a.id=b.article
   where b.bureau=p.slug and a.status='published' and b.ends_at>now() and
     ((b.stream='En vivo' and b.confirmed) or (not staff and b.stream='Cancelada'))) then raise exception 'Already live or suspended'; end if;
 result:=app_private.quick_dispatch(payload);
 update public.bureau_stories set live_source=src,simulcast=extra where article=result;
 insert into public.live_history(actor,item,bureau,action,details) values(auth.uid(),result,p.slug,
 case when payload->>'mode' in ('direct','publish') and payload->>'stream'='En vivo' then 'Activada' else 'Preparada' end,
 jsonb_build_object('source',src,'end',payload->>'ends'));
 return result;
end $$;


revoke all on function app_private.route_dispatch(jsonb) from public,anon,authenticated,service_role;

create table app_private.delegated_history(
 request_id uuid primary key,
 actor uuid not null, bureau text not null, author_id uuid, article uuid not null,
 operation text not null, at_time timestamptz not null default clock_timestamp(),
 prior jsonb, revision jsonb not null
);
revoke all on app_private.delegated_history from public,anon,authenticated,service_role;
alter table app_private.delegated_history enable row level security;
create index delegated_item_history on app_private.delegated_history(article,at_time);

-- Preserve the public RPC contract. Only signed-in admins can request delegation.
create or replace function public.quick_dispatch(payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 p public.bureaus;
 request_key uuid;
 result uuid;
 item uuid:=(payload->>'item')::uuid;
 mode text:=payload->>'mode';
 fmt text:=payload->>'kind';
 plan timestamptz;
 original jsonb;
 previous public.articles;
 photo uuid;
 gallery jsonb:='[]';
 link text:=nullif(payload->>'url','');
begin
 if payload->>'delegated' is distinct from 'true' then
   return app_private.route_dispatch(payload);
 end if;
 if actor is null or not app_private.editorial_access('{admin}') or payload->>'authorized' is distinct from 'true'
    or mode is null or mode not in ('publish','draft','schedule') then raise exception 'Forbidden'; end if;
 request_key:=(payload->>'requestId')::uuid;
 if request_key is null then raise exception 'Missing operation';end if;
 select * into strict p from public.bureaus where slug=payload->>'bureau' for update;
 select article into result from app_private.delegated_history where request_id=request_key and delegated_history.actor=auth.uid() and bureau=p.slug;
 if found then return result; end if;
 if mode<>'draft' and (not p.visible or (coalesce(payload->>'project','')<>'' and not exists(
   select from public.bureau_series where slug=payload->>'project' and bureau=p.slug and visible))) then raise exception 'Private profile';end if;
 if fmt='Directo' and (mode<>'publish' or item is not null) then raise exception 'Use live controls';end if;
 if mode='schedule' then
   plan:=(payload->>'scheduledAt')::timestamptz;
   if plan is null or not isfinite(plan) or plan<=clock_timestamp() then raise exception 'Invalid schedule';end if;
   payload:=payload||jsonb_build_object('mode','draft');
 end if;
 if item is not null then
   select * into strict previous from public.articles where id=item and content_origin='correspondent' and is_original for update;
   if (previous.author_id is not null and previous.author_id is distinct from p.account)
      or (previous.status='published' and mode<>'publish')
      or exists(select from public.bureau_stories where article=item and (kind='Directo' or bureau is not null and bureau<>p.slug))
   then raise exception 'Author or state mismatch';end if;
   select jsonb_build_object('article',to_jsonb(previous),'story',to_jsonb(b)) into original from (select 1) t left join public.bureau_stories b on b.article=item;
 end if;
 if fmt<>'Directo' and link is not null and (link like '%/live' or exists(
   select from public.articles a left join public.bureau_stories b on b.article=a.id
    where (b.bureau=p.slug or a.author_id=p.account) and a.content_origin='correspondent'
    and a.id is distinct from item and a.status<>'archived' and b.kind is distinct from 'Directo'
    and regexp_replace(a.video_url,'^https://www[.]youtube[.]com/(watch[?]v=|shorts/)','yt:')=
        regexp_replace(link,'^https://www[.]youtube[.]com/(watch[?]v=|shorts/)','yt:')
 )) then raise exception 'Duplicate link';end if;
 result:=app_private.route_dispatch(payload);
 if fmt='Artículo' and payload->>'topic' in ('Reportaje','Entrevista') then
   update public.articles set article_type=lower(payload->>'topic')::public.article_type where id=result;
 end if;
 if mode='schedule' then
   update public.articles set status='scheduled',scheduled_at=plan,approved_by=actor,approved_at=now() where id=result;
 else
   update public.articles set scheduled_at=null where id=result and scheduled_at is not null;
 end if;
 if fmt='Fotografía' and payload ? 'gallery' then
   if jsonb_array_length(payload->'gallery')>11 then raise exception 'Gallery limit';end if;
   for photo in select value::uuid from jsonb_array_elements_text(payload->'gallery') loop
     if photo=(payload->>'poster')::uuid or gallery @> jsonb_build_array(jsonb_build_object('url','/api/public/media/'||photo)) then raise exception 'Duplicate photo';end if;
     update public.dispatch_files set article=result where id=photo and mime='image/jpeg'
       and ((owner_id=actor and article is null) or article=result);
     if not found then raise exception 'Forbidden photo';end if;
     gallery:=gallery||jsonb_build_array(jsonb_build_object('url','/api/public/media/'||photo,'caption',''));
   end loop;
   update public.articles set gallery_images=gallery where id=result;
 end if;
 insert into app_private.delegated_history(request_id,actor,bureau,author_id,article,operation,prior,revision)
 select request_key,actor,p.slug,a.author_id,result,case when fmt='Directo' then 'live' when mode='publish' and previous.status='published' then 'edit' else mode end,
 original,jsonb_build_object('article',to_jsonb(a),'story',to_jsonb(b))
 from public.articles a join public.bureau_stories b on b.article=a.id where a.id=result;
 return result;
end $$;
revoke all on function public.quick_dispatch(jsonb) from public,anon,service_role;
grant execute on function public.quick_dispatch(jsonb) to authenticated;
