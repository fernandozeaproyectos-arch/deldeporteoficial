WITH dirty AS (
  SELECT
    id,
    title AS old_title,
    excerpt AS old_excerpt,
    CASE
      WHEN id = '134607f6-3213-47c6-b7dc-072abb79fed7'::uuid
        THEN 'Jalen Brunson aparecerá como invitado en Law & Order: SVU'
      WHEN id = 'c647658e-35d5-471b-bdc6-d8285a5d475d'::uuid
        THEN 'Marc Márquez y Jorge Martín protagonizan un intenso duelo en la Sprint'
      ELSE btrim(
        regexp_replace(
          regexp_replace(
            regexp_replace(
              regexp_replace(
                regexp_replace(
                  regexp_replace(
                    title,
                    '^(?:Por[[:space:]]+)?(?:David Freire|Raquel Izquierdo Criado|Radio Marca[[:space:]]+Raquel Izquierdo Criado)[[:space:]]+',
                    '', 'i'
                  ),
                  '^(?:En[[:space:]]+)?(?:Whatsapp|Facebook|Twitter|Envelope|LinkedIn|Instagram|Telegram|Google|X|por Mail)(?:[[:space:]]+(?:en|por)[[:space:]]+(?:Whatsapp|Facebook|Twitter|Envelope|LinkedIn|Instagram|Telegram|Google|X|Mail))*[[:space:]]+',
                  '', 'i'
                ),
                '(?:Creada|Última actualización|Publicado|Actualizado)[[:space:]]*:[[:space:]]*[0-3]?[0-9][./-][0-1]?[0-9][./-](?:20)?[0-9]{2}(?:[[:space:]-]+[0-2]?[0-9][.:][0-5][0-9])?',
                ' ', 'gi'
              ),
              '(?:^|[[:space:]])(?:en[[:space:]]+|por[[:space:]]+)?(?:Whatsapp|Facebook|Twitter|Envelope|LinkedIn|Instagram|Telegram|por Mail)(?=[[:space:]]|$)',
              ' ', 'gi'
            ),
            '^[[:space:]]*[0-3]?[0-9][./-][0-1]?[0-9][./-](?:20)?[0-9]{2}[[:space:]]+[0-2]?[0-9][.:][0-5][0-9][[:space:]]*',
            '', 'i'
          ),
          '[[:space:]]+', ' ', 'g'
        ),
        ' ,:;–—-|'
      )
    END AS new_title,
    CASE
      WHEN id = '134607f6-3213-47c6-b7dc-072abb79fed7'::uuid
        THEN 'Jalen Brunson aparecerá como invitado en Law & Order: SVU.'
      WHEN id = 'c647658e-35d5-471b-bdc6-d8285a5d475d'::uuid
        THEN 'Marc Márquez y Jorge Martín protagonizan un intenso duelo en la Sprint.'
      ELSE btrim(
        regexp_replace(
          regexp_replace(
            regexp_replace(
              regexp_replace(
                regexp_replace(
                  regexp_replace(
                    coalesce(excerpt, ''),
                    '^(?:Por[[:space:]]+)?(?:David Freire|Raquel Izquierdo Criado|Radio Marca[[:space:]]+Raquel Izquierdo Criado)[[:space:]]+',
                    '', 'i'
                  ),
                  '^(?:En[[:space:]]+)?(?:Whatsapp|Facebook|Twitter|Envelope|LinkedIn|Instagram|Telegram|Google|X|por Mail)(?:[[:space:]]+(?:en|por)[[:space:]]+(?:Whatsapp|Facebook|Twitter|Envelope|LinkedIn|Instagram|Telegram|Google|X|Mail))*[[:space:]]+',
                  '', 'i'
                ),
                '(?:Creada|Última actualización|Publicado|Actualizado)[[:space:]]*:[[:space:]]*[0-3]?[0-9][./-][0-1]?[0-9][./-](?:20)?[0-9]{2}(?:[[:space:]-]+[0-2]?[0-9][.:][0-5][0-9])?',
                ' ', 'gi'
              ),
              '(?:^|[[:space:]])(?:en[[:space:]]+|por[[:space:]]+)?(?:Whatsapp|Facebook|Twitter|Envelope|LinkedIn|Instagram|Telegram|por Mail)(?=[[:space:]]|$)',
              ' ', 'gi'
            ),
            '^[[:space:]]*[0-3]?[0-9][./-][0-1]?[0-9][./-](?:20)?[0-9]{2}[[:space:]]+[0-2]?[0-9][.:][0-5][0-9][[:space:]]*',
            '', 'i'
          ),
          '[[:space:]]+', ' ', 'g'
        ),
        ' ,:;–—-|'
      )
    END AS new_excerpt
  FROM public.articles
  WHERE
    id IN (
      '134607f6-3213-47c6-b7dc-072abb79fed7'::uuid,
      'c647658e-35d5-471b-bdc6-d8285a5d475d'::uuid
    )
    OR coalesce(title, '') ~* '(última actualización|creada[[:space:]]*:|whatsapp|facebook|twitter|envelope|linkedin|instagram|telegram|por mail)'
    OR coalesce(excerpt, '') ~* '(última actualización|creada[[:space:]]*:|whatsapp|facebook|twitter|envelope|linkedin|instagram|telegram|por mail)'
)
UPDATE public.articles AS a
SET
  title = NULLIF(d.new_title, ''),
  excerpt = NULLIF(d.new_excerpt, ''),
  seo_title = NULLIF(d.new_title, ''),
  seo_description = NULLIF(d.new_excerpt, '')
FROM dirty AS d
WHERE a.id = d.id
  AND d.new_title <> ''
  AND d.new_excerpt <> ''
  AND (
    a.title IS DISTINCT FROM d.new_title
    OR a.excerpt IS DISTINCT FROM d.new_excerpt
    OR a.seo_title IS DISTINCT FROM d.new_title
    OR a.seo_description IS DISTINCT FROM d.new_excerpt
  );