DELETE FROM public.articles
WHERE category = 'champions';

ALTER TYPE public.article_category RENAME TO article_category_old;

CREATE TYPE public.article_category AS ENUM ('mundial-2026', 'futbol', 'formula-1', 'historias');

ALTER TABLE public.articles
ALTER COLUMN category TYPE public.article_category
USING category::text::public.article_category;

DROP TYPE public.article_category_old;

UPDATE public.articles
SET image_url = NULL
WHERE image_url IS NOT NULL
  AND (
    image_url ~* '(xhcdn\.com|pinimg\.com|pinterest\.|ytimg\.com|youtube\.com|m\.media-amazon\.com|amazon\.com|wallpapercave\.com|clipart-library\.com|decalboy\.com|wixmp\.com|vecteezy\.com|images\.unsplash\.com|upload\.wikimedia\.org|c8\.alamy\.com|live\.staticflickr\.com|flickr\.com|shaphub\.com|charlesrussellspeechlys\.com|newcastle-hospitals\.nhs\.uk|anitahealthy\.com|eadbox\.com|agenciapressnoticias\.com)'
    OR image_url ~* '(porn|sex|nsfw|logo|icon|avatar|sprite|placeholder|default[-_]?image|blank|poster|wallpaper|template|planner|worksheet|thumbnail|thumb-lvlt|oardefault|sddefault|mqdefault|hqdefault|sticker|vector|illustration|mockup|favicon)'
  );
