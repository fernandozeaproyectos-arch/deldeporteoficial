update storage.buckets set file_size_limit=2000000000,public=false where id='dispatch-media';
create table public.dispatch_limits(
 singleton boolean primary key default true check(singleton),
 mb integer not null check(mb between 1 and 2000),
 seconds integer not null check(seconds between 1 and 3600)
);
alter table public.dispatch_limits enable row level security;
revoke all on public.dispatch_limits from public,anon,authenticated;
grant select,update on public.dispatch_limits to service_role;
insert into public.dispatch_limits(mb,seconds) values(2000,3600);
