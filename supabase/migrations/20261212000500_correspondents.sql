-- Metadata is managed only by the authenticated server. Public projections omit account data.
create table public.bureaus(
 slug text primary key check(slug ~ '^[a-z0-9][a-z0-9-]{1,79}$'),
 account uuid unique references public.profiles(id) on delete set null,
 name text not null, city text not null, country text not null,
 bio text not null default '', portrait text not null default '',
 instagram text not null default '', tiktok text not null default '', youtube text not null default '',
 visible boolean not null default false
);
create table public.bureau_series(
 slug text primary key check(slug ~ '^[a-z0-9][a-z0-9-]{1,79}$'),
 bureau text not null references public.bureaus(slug),
 name text not null, description text not null default '',
 sponsor text not null default '', destination text not null default '',
 visible boolean not null default false
);
create table public.bureau_invites(
 id uuid primary key default gen_random_uuid(), bureau text unique not null references public.bureaus(slug),
 email text not null, expires timestamptz not null default now()+interval '7 days'
);
create table public.bureau_stories(
 article uuid primary key references public.articles(id) on delete cascade,
 series text references public.bureau_series(slug),
 kind text not null check(kind in ('Artículo','Vídeo','Short','Cobertura')),
 feedback text not null default '',
 cover uuid references public.editorial_photos(id) on delete set null
);
alter table public.bureaus enable row level security;
alter table public.bureau_series enable row level security;
alter table public.bureau_invites enable row level security;
alter table public.bureau_stories enable row level security;
revoke all on public.bureaus,public.bureau_series,public.bureau_invites,public.bureau_stories from public,anon,authenticated;
grant select,insert,update,delete on public.bureaus,public.bureau_series,public.bureau_invites,public.bureau_stories to service_role;

insert into public.bureaus(slug,name,city,country) values('el-kelbys','EL KELBYS','Madrid','España');
insert into public.bureau_series(slug,bureau,name) values('desde-madrid-con-el-kelbys','el-kelbys','Desde Madrid con EL KELBYS');

create function public.join_bureau(ticket uuid) returns void language plpgsql security definer set search_path='' as $$
declare target text;
begin
 if not app_private.editorial_session() or exists(select from public.user_roles where user_id=auth.uid()) then raise exception 'Forbidden'; end if;
 delete from public.bureau_invites i where id=ticket and expires>now() and exists(
 select from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null and lower(u.email)=lower(i.email))
 returning bureau into target;
 update public.bureaus set account=auth.uid() where slug=target and account is null;
 if not found then raise exception 'Invalid invitation'; end if;
 insert into public.user_roles(user_id,role) values(auth.uid(),'contributor');
end $$;

create function public.write_dispatch(item uuid, headline text, summary text, body text, section public.article_category,
 send boolean, project text, format_name text, video text) returns uuid
language plpgsql security definer set search_path='' as $$
declare owner_row public.bureaus; result uuid;
begin
 select * into strict owner_row from public.bureaus where account=auth.uid();
 if project is not null and not exists(select from public.bureau_series where slug=project and bureau=owner_row.slug)
 then raise exception 'Unknown project'; end if;
 if (video is not null and video !~ '^https://www.youtube.com/watch[?]v=[a-zA-Z0-9_-]{11}$') or
 (format_name in ('Short','Vídeo') and video is null) then raise exception 'Invalid video'; end if;
 result:=public.save_submission(item,headline,summary,body,section,send);
 update public.articles set author=owner_row.name,video_url=video where id=result;
 insert into public.bureau_stories(article,series,kind) values(result,project,format_name)
 on conflict(article) do update set series=excluded.series,kind=excluded.kind;
 return result;
end $$;

create function public.review_dispatch(item uuid, decision text, note text, photo uuid, version_at timestamptz) returns void
language plpgsql security definer set search_path='' as $$
declare story public.articles;
begin
 if not app_private.editorial_access('{admin,editor}') or decision not in ('return','publish') or decision is null then raise exception 'Forbidden'; end if;
 select * into strict story from public.articles where id=item and is_original and content_origin='correspondent'
 and status='review' and updated_at is not distinct from version_at for update;
 if photo is not null and not exists(select from public.editorial_photos where article_id=item and id=photo) then raise exception 'Invalid photo'; end if;
 if decision='publish' then
   update public.articles set status='published',published_at=now(),editor_id=auth.uid(),approved_at=now(),approved_by=auth.uid(),
   image_url=case when photo is null then image_url else '/api/public/dispatch/'||photo::text end,
   image_status=case when photo is null then image_status else 'stored' end where id=item;
 else
   if coalesce(length(trim(note)),0)<3 then raise exception 'Feedback required'; end if;
   update public.articles set status='draft',editor_id=auth.uid(),approved_at=null,approved_by=null where id=item;
 end if;
 insert into public.bureau_stories(article,kind,feedback,cover) values(item,'Artículo',left(coalesce(note,''),1000),case when decision='publish' then photo end)
 on conflict(article) do update set feedback=excluded.feedback,cover=excluded.cover;
end $$;
revoke all on function public.join_bureau(uuid),public.write_dispatch(uuid,text,text,text,public.article_category,boolean,text,text,text),public.review_dispatch(uuid,text,text,uuid,timestamptz) from public,anon;
grant execute on function public.join_bureau(uuid),public.write_dispatch(uuid,text,text,text,public.article_category,boolean,text,text,text),public.review_dispatch(uuid,text,text,uuid,timestamptz) to authenticated;
grant select on public.editorial_photos to service_role;

-- Preserve attribution and assignment when suspending or resuming a contributor.
create function public.bureau_membership(handle text, enabled boolean) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
 if not app_private.editorial_access('{admin}') then raise exception 'Forbidden'; end if;
 select account into strict actor from public.bureaus where slug=handle and account is not null for update;
 if enabled then
   if exists(select from public.user_roles where user_id=actor and role<>'contributor') then raise exception 'Mixed roles'; end if;
   insert into public.user_roles(user_id,role) values(actor,'contributor') on conflict do nothing;
 else
   delete from public.user_roles where user_id=actor and role='contributor';
 end if;
end $$;
revoke all on function public.bureau_membership(text,boolean) from public,anon;
grant execute on function public.bureau_membership(text,boolean) to authenticated;
