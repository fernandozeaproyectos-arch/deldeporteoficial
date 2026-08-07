-- 1) Decodificación de entidades HTML en notas existentes
CREATE OR REPLACE FUNCTION public.decode_html_entities(txt text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE WHEN txt IS NULL THEN NULL ELSE
    replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(
    replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(
    replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(
      txt,
      '&aacute;','á'),'&eacute;','é'),'&iacute;','í'),'&oacute;','ó'),'&uacute;','ú'),
      '&Aacute;','Á'),'&Eacute;','É'),'&Iacute;','Í'),'&Oacute;','Ó'),'&Uacute;','Ú'),
      '&ntilde;','ñ'),'&Ntilde;','Ñ'),'&uuml;','ü'),'&Uuml;','Ü'),'&ccedil;','ç'),
      '&ldquo;','“'),'&rdquo;','”'),'&lsquo;','‘'),'&rsquo;','’'),'&hellip;','…'),
      '&ndash;','–'),'&mdash;','—'),'&nbsp;',' '),'&quot;','"'),'&apos;',''''),
      '&#39;',''''),'&lt;','<'),'&gt;','>'),'&iquest;','¿'),'&amp;','&')
  END;
$$;

UPDATE public.articles
SET title = public.decode_html_entities(title),
    excerpt = public.decode_html_entities(excerpt),
    content = public.decode_html_entities(content),
    seo_title = public.decode_html_entities(seo_title),
    seo_description = public.decode_html_entities(seo_description)
WHERE title ~ '&[a-zA-Z#0-9]+;'
   OR excerpt ~ '&[a-zA-Z#0-9]+;'
   OR content ~ '&[a-zA-Z#0-9]+;'
   OR seo_title ~ '&[a-zA-Z#0-9]+;'
   OR seo_description ~ '&[a-zA-Z#0-9]+;';

-- 2) Notas con navegación / teasers de otra noticia → a revisión
UPDATE public.articles
SET status = 'review'
WHERE status = 'published'
  AND (content ~* 'Inicio\s*»' OR content ~* '\|\s*Foto:' OR content ~* 'Por:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+\s+[A-ZÁÉÍÓÚÑ]');
