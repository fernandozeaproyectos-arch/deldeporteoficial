ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS image_source_url text,
  ADD COLUMN IF NOT EXISTS image_license text,
  ADD COLUMN IF NOT EXISTS needs_source_review boolean NOT NULL DEFAULT false;

UPDATE public.articles
SET needs_source_review = true
WHERE status = 'published' AND coalesce(source_url, '') = '';