UPDATE public.articles
SET
  excerpt = replace(
    replace(excerpt, 'cuentas de tras', 'cuentas de Instagram tras'),
    'cuenta de en la', 'cuenta de Instagram en la'
  ),
  seo_description = replace(
    replace(coalesce(seo_description, excerpt), 'cuentas de tras', 'cuentas de Instagram tras'),
    'cuenta de en la', 'cuenta de Instagram en la'
  )
WHERE excerpt LIKE '%cuentas de tras%'
   OR excerpt LIKE '%cuenta de en la%';

UPDATE public.articles
SET
  title = 'Fichaje de Julián Álvarez: última hora del mercado',
  excerpt = 'Vuelve la magia, vuelve Carlos Alcaraz.',
  seo_title = 'Fichaje de Julián Álvarez: última hora del mercado',
  seo_description = 'Vuelve la magia, vuelve Carlos Alcaraz.'
WHERE id = '0c8f6fff-696e-43b7-9663-635eb7a0e0f2'::uuid;