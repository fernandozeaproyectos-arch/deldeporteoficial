-- Revisión editorial mecánica: NO borra registros, solo pasa a 'review'.
WITH dup AS (
  SELECT id FROM (
    SELECT id,
           row_number() OVER (
             PARTITION BY lower(regexp_replace(title, '[^a-z0-9áéíóúñ ]', '', 'gi'))
             ORDER BY published_at
           ) AS rn
    FROM public.articles
    WHERE status = 'published' AND published_at > now() - interval '48 hours'
  ) t WHERE rn > 1
)
UPDATE public.articles a
   SET status = 'review', updated_at = now()
 WHERE a.status = 'published'
   AND (
     -- femenil / Expansión MX
     a.title ~* '(femenil|femenina|women)' OR a.excerpt ~* '(femenil|femenina)'
     OR a.title ~* 'liga de expansi' OR a.excerpt ~* 'liga de expansi'
     -- fuente inválida o ausente (solo notas automáticas recientes)
     OR (a.author_id IS NULL AND a.published_at > now() - interval '7 days'
         AND (a.source_url IS NULL OR a.source_url = '' OR a.source_url ILIKE '%bing.com%' OR a.source ILIKE '%bing%'))
     -- titulares inconclusos o fragmentos
     OR a.title ~* '(de cara|ya están|ya estan|durante la presentación|y que|para el|con el|tras la|en la|que el|del)\s*$'
     OR a.title ~ '^(Así,|Estamos exactamente|En una era|El polaco fue quien)'
     OR a.title ~ ',\s*$'
     OR length(a.title) > 125
     -- entradilla truncada o con residuos
     OR a.excerpt ~* '(whatsapp|facebook|twitter|envelope|compartir|minuto a minuto|última actualización)'
     OR a.excerpt ~ '\w-$'
     OR length(a.excerpt) < 60
     -- duplicados de las últimas 48 h
     OR a.id IN (SELECT id FROM dup)
   );