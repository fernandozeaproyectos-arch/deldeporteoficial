ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS content_modified_at timestamptz;
UPDATE public.articles SET content_modified_at = published_at WHERE content_modified_at IS NULL;