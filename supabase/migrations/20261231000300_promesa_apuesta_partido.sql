-- La apuesta pasa de meses a partidos (o «más adelante») y se añade el video de mejores goles.
alter table public.cr7_votes alter column month drop not null;
alter table public.cr7_votes add column if not exists pick text check (pick is null or pick ~ '^(\d{1,12}|later)$');
alter table public.cr7_promise add column if not exists highlight_video_url text;
-- deshacer: alter table public.cr7_votes drop column if exists pick; alter table public.cr7_promise drop column if exists highlight_video_url;
