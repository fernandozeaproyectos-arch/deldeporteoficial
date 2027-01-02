-- Piezas de datos para Instagram (resultados, título, descenso, goleadores): nuevo tipo «lista».
-- Para deshacer: borrar las filas kind='lista' y volver a la restricción ('duelo','ficha').
alter table public.ig_card_posts drop constraint if exists ig_card_posts_kind_check;
alter table public.ig_card_posts add constraint ig_card_posts_kind_check check (kind in ('duelo','ficha','lista'));
