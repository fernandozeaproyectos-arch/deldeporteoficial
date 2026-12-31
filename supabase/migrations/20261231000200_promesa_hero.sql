-- Foto principal de Cristiano en la página de la promesa (y su crédito de autor/licencia).
alter table public.cr7_promise add column if not exists hero_image_url text;
alter table public.cr7_promise add column if not exists hero_credit text;
-- deshacer: alter table public.cr7_promise drop column if exists hero_image_url, drop column if exists hero_credit;
