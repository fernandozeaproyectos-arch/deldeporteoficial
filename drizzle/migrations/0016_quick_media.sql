alter table public.bureaus add column specialties text not null default '';
alter table public.bureau_series add column topics text not null default '',
 add column logo text not null default '',add column commercial boolean not null default false,
 add column since date, add column until_day date, add check(since<=until_day);
update public.bureaus set instagram='https://www.instagram.com/elkelbys/',youtube='https://www.youtube.com/@kelbys7',tiktok='https://www.tiktok.com/@elkelbys'
where slug='el-kelbys';
update public.bureau_series set topics='Santiago Bernabéu, Valdebebas, Llegadas al entrenamiento, Entrevistas con aficionados, Previa y pospartido, Fútbol español' where slug='desde-madrid-con-el-kelbys';

-- Bucket creado con la herramienta de almacenamiento; aquí solo se comprueba el resultado.
DO $chk$ BEGIN IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='dispatch-media' AND NOT public AND allowed_mime_types=ARRAY['video/mp4','video/quicktime','image/jpeg']) THEN RAISE EXCEPTION 'dispatch-media bucket mismatch'; END IF; END $chk$;
create policy dispatch_private on storage.objects as restrictive for all to anon,authenticated
 using(bucket_id<>'dispatch-media') with check(bucket_id<>'dispatch-media');
create table public.dispatch_files(
 id uuid primary key,owner_id uuid not null, mime text not null check(mime in ('video/mp4','video/quicktime','image/jpeg')),
 created_at timestamptz default now(),article uuid references public.articles on delete set null
);
alter table public.dispatch_files enable row level security;
revoke all on public.dispatch_files from public,anon,authenticated;
grant all on public.dispatch_files to service_role;
alter table public.bureau_stories drop constraint bureau_stories_kind_check,
 add check(kind in ('Artículo','Vídeo','Short','Cobertura','Fotografía','Directo')),
 add column bureau text references public.bureaus,add column topic text,add column recorded date,
 add column stream text check(stream in ('Programada','En vivo','Finalizada','Cancelada')),
 add column begins timestamptz,add column ends_at timestamptz,add column confirmed boolean default false,
 add column asset uuid references public.dispatch_files,add column poster uuid references public.dispatch_files;
create index dispatch_files_article on public.dispatch_files(article);

create function public.quick_dispatch(payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare
 staff boolean:=app_private.editorial_access('{admin,editor}');
 actor uuid:=auth.uid();
 person public.bureaus;
 item uuid:=(payload->>'item')::uuid;
 pid text:=nullif(payload->>'project','');
 fmt text:=payload->>'kind';
 mode text:=payload->>'mode';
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
 if not (staff or app_private.editorial_access('{contributor}')) or mode is null or mode not in ('draft','review','publish')
 or (mode='publish' and not staff) then raise exception 'Forbidden'; end if;
 select * into strict person from public.bureaus where slug=payload->>'bureau' and (staff or account=actor);
 if pid is not null and not exists(select from public.bureau_series where slug=pid and bureau=person.slug) then raise exception 'Invalid project'; end if;
 if coalesce(length(trim(payload->>'title')),0) not between 3 and 220 or coalesce(length(trim(payload->>'description')),0) not between 1 and 500
 or coalesce(length(payload->>'body'),0)>100000 then raise exception 'Invalid text'; end if;
 if item is not null then
 select * into strict prev from public.articles where id=item and is_original and content_origin='correspondent' and status='draft'
 and approved_at is null and (staff or author_id=actor) and updated_at=(payload->>'version')::timestamptz for update;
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
 values(item,payload->>'title','original-'||item,(payload->>'category')::public.article_category,'draft',person.account,person.name,actor,'correspondent',true,payload->>'description',payload->>'description');
 end if;
 update public.articles set title=payload->>'title',excerpt=payload->>'description',content=coalesce(nullif(payload->>'body',''),payload->>'description'),
 category=(payload->>'category')::public.article_category,status=status_name,video_url=link,image_url=cover_url,
 image_status=case when cover_url is not null then 'stored' end,
 article_type=(case fmt when 'Vídeo' then 'video' when 'Fotografía' then 'galeria' when 'Directo' then 'noticia' else 'noticia' end)::public.article_type,
 editor_id=case when staff then actor else editor_id end,approved_by=case when mode='publish' then actor end,
 approved_at=case when mode='publish' then now() end,published_at=now() where id=item;
 update public.dispatch_files set article=item where id in (asset_id,poster_id);
 insert into public.bureau_stories(article,bureau,series,kind,topic,recorded,asset,poster,stream,begins,ends_at,confirmed)
 values(item,person.slug,pid,fmt,left(payload->>'topic',120),(payload->>'recorded')::date,asset_id,poster_id,live_state,start_time,stop_time,
 coalesce(mode='publish' and live_state='En vivo' and (payload->>'confirmed')::boolean and now() between start_time and stop_time,false))
 on conflict(article) do update set series=excluded.series,kind=excluded.kind,topic=excluded.topic,recorded=excluded.recorded,asset=excluded.asset,
 poster=excluded.poster,stream=excluded.stream,begins=excluded.begins,ends_at=excluded.ends_at,confirmed=excluded.confirmed;
 return item;
end $$;

create function public.set_dispatch_stream(item uuid,state text,verified boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if not app_private.editorial_access('{admin,editor}') or state is null then raise exception 'Forbidden';end if;
 update public.bureau_stories set stream=state,confirmed=state='En vivo' and verified
 where article=item and kind='Directo' and exists(select from public.articles where id=item and status='published' and approved_at is not null)
 and (state<>'En vivo' or (verified and now()>=begins and now()<ends_at));
 if not found then raise exception 'Invalid transition';end if;
end $$;
revoke all on function public.quick_dispatch(jsonb),public.set_dispatch_stream(uuid,text,boolean) from public,anon;
grant execute on function public.quick_dispatch(jsonb),public.set_dispatch_stream(uuid,text,boolean) to authenticated;
