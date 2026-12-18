-- Editorial artwork only. Existing profiles, projects and access policies remain unchanged.
alter table public.bureaus add column if not exists cover_url text not null default '';
alter table public.bureau_series add column if not exists cover_url text not null default '';
NOTIFY pgrst, 'reload schema';
