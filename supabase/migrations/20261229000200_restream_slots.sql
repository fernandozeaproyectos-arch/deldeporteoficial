-- Hasta 3 cuentas de Restream por corresponsal (por ejemplo, una para YouTube + Instagram
-- y otra para TikTok). Las filas que ya existen pasan a ser la cuenta 1. Se puede
-- ejecutar varias veces sin error.

alter table public.restream_connections add column if not exists slot smallint not null default 1;
alter table public.restream_connections add column if not exists label text;
alter table public.restream_connections drop constraint if exists restream_connections_slot_check;
alter table public.restream_connections add constraint restream_connections_slot_check check (slot between 1 and 3);
alter table public.restream_connections drop constraint if exists restream_connections_pkey;
alter table public.restream_connections add constraint restream_connections_pkey primary key (bureau, slot);

alter table public.restream_lives add column if not exists slot smallint not null default 1;
alter table public.restream_lives drop constraint if exists restream_lives_slot_check;
alter table public.restream_lives add constraint restream_lives_slot_check check (slot between 1 and 3);
alter table public.restream_lives drop constraint if exists restream_lives_pkey;
alter table public.restream_lives add constraint restream_lives_pkey primary key (bureau, slot);

alter table public.restream_oauth_states add column if not exists slot smallint not null default 1;

-- Reversión (borra las cuentas 2 y 3):
-- delete from public.restream_connections where slot > 1;
-- delete from public.restream_lives where slot > 1;
-- alter table public.restream_connections drop constraint restream_connections_pkey, add primary key (bureau), drop column slot, drop column label;
-- alter table public.restream_lives drop constraint restream_lives_pkey, add primary key (bureau), drop column slot;
-- alter table public.restream_oauth_states drop column slot;
