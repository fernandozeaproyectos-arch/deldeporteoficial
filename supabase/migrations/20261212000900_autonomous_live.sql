-- Run after direct_dispatch. Grants are bound to the account, not a reusable slug.
create table public.live_access(
 account uuid primary key references public.profiles(id) on delete cascade,
 enabled boolean not null default false, official_tt boolean not null default false,
 official_yt boolean not null default false, channel text not null default '',
 minutes int not null default 60 check(minutes between 15 and 360),
 check(not official_yt or channel ~ '^https://www\.youtube\.com/(@[[:alnum:]_.-]+|channel/UC[\w-]{22})$')
);
create table public.live_channels(video text primary key, channel text not null, checked timestamptz not null default now());
create table public.live_history(
 at_time timestamptz not null default clock_timestamp(), actor uuid, item uuid,
 bureau text, action text not null, details jsonb not null default '{}'
);
alter table public.live_history enable row level security;
alter table public.live_access enable row level security;
alter table public.live_channels enable row level security;
revoke all on public.live_history,public.live_access,public.live_channels from public,anon,authenticated,service_role;
grant select on public.live_access, public.live_history to service_role;
grant select,insert,update on public.live_channels to service_role;
insert into public.live_access(account,enabled,official_tt)
 select account,true,true from public.bureaus where slug='el-kelbys' and account is not null;
alter table public.bureau_stories add column live_source text, add column simulcast text;
create function public.configure_live(handle text, permission jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare uid uuid;
begin
 if not app_private.editorial_access('{admin}') then raise exception 'Forbidden';end if;
 select account into strict uid from public.bureaus where slug=handle and account is not null for update;
 insert into public.live_access values(uid,(permission->>'enabled')::boolean,(permission->>'official_tt')::boolean,
 (permission->>'official_yt')::boolean,permission->>'channel',(permission->>'minutes')::int)
 on conflict(account) do update set enabled=excluded.enabled, official_tt=excluded.official_tt,official_yt=excluded.official_yt,channel=excluded.channel,minutes=excluded.minutes;
 insert into public.live_history(actor,bureau,action,details) values(auth.uid(),handle,'Permisos',permission);
end $$;

-- Keep the original submission and ownership checks, closing direct RPC bypasses.
alter function public.quick_dispatch(jsonb) set schema app_private;
revoke all on function app_private.quick_dispatch(jsonb) from public,anon,authenticated,service_role;
create function public.quick_dispatch(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare
 p public.bureaus; g public.live_access; result uuid; yt text; expected text;
 src text:=payload->>'liveSource'; link text:=payload->>'url'; extra text:=nullif(payload->>'simulcast','');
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
 if not staff then
   select * into strict g from public.live_access where account=auth.uid() and enabled for update;
   if payload->>'mode' is distinct from 'direct' or payload->>'item' is not null or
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

create or replace function public.set_dispatch_stream(item uuid,state text,verified boolean) returns void
language plpgsql security definer set search_path='' as $$
declare b public.bureau_stories; staff boolean:=app_private.editorial_access('{admin,editor}');
begin
 select * into strict b from public.bureau_stories where article=item and kind='Directo' for update;
 if not exists(select from public.articles a join public.bureaus p on p.slug=b.bureau where a.id=item and a.status='published'
 and a.approved_at is not null and (staff or (app_private.editorial_access('{contributor}') and a.author_id=auth.uid() and p.account=auth.uid())))
 then raise exception 'Forbidden';end if;
 if not staff and (state not in ('Finalizada','Ampliar') or b.stream<>'En vivo' or not b.confirmed or b.ends_at<=now()) then raise exception 'Forbidden';end if;
 if state='Ampliar' then
   if b.stream<>'En vivo' or not b.confirmed or b.ends_at<=now() or (not staff and not exists(
    select from public.live_access where account=auth.uid() and enabled and
     (b.live_source<>'tt-team' or official_tt) and (b.live_source<>'yt-team' or official_yt)))
     then raise exception 'Cannot extend';end if;
   update public.bureau_stories set ends_at=ends_at+interval '30 minutes' where article=item;
 elsif state in ('En vivo','Finalizada','Cancelada','Programada') then
   if state='En vivo' and (verified is not true or now()<b.begins or now()>=b.ends_at) then raise exception 'Invalid time';end if;
   update public.bureau_stories set stream=state,confirmed=state='En vivo' where article=item;
 else raise exception 'Invalid state';end if;
 insert into public.live_history(actor,item,bureau,action,details)
 select auth.uid(),item,b.bureau,state,jsonb_build_object('end',ends_at) from public.bureau_stories where article=item;
end $$;
create function app_private.log_live_withdrawal() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.live_history(actor,item,bureau,action) select auth.uid(),new.id,bureau,'Retirada' from public.bureau_stories where article=new.id and kind='Directo';
 return new;
end $$;
create trigger live_withdrawal after update of status on public.articles for each row
 when(old.status='published' and new.status='archived' and new.content_origin='correspondent') execute function app_private.log_live_withdrawal();
revoke all on function public.configure_live(text,jsonb),public.quick_dispatch(jsonb),public.set_dispatch_stream(uuid,text,boolean) from public,anon;
grant execute on function public.configure_live(text,jsonb),public.quick_dispatch(jsonb),public.set_dispatch_stream(uuid,text,boolean) to authenticated;

-- Compute timeout records from the actual deadline; no cron or extra writes.
create view public.live_log with (security_invoker=true) as
 select at_time,actor,item,bureau,action from public.live_history
 union all
 select b.ends_at,null::uuid,b.article,b.bureau,'Vencida' from public.bureau_stories b
 join public.articles a on a.id=b.article
 where b.confirmed and b.stream='En vivo' and b.ends_at<=now() and a.status='published';
revoke all on public.live_log from public,anon,authenticated;
grant select on public.live_log to service_role;
