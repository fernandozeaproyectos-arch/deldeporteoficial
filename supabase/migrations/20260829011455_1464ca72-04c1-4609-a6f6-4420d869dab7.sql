ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS rewritten_at timestamptz;
CREATE INDEX IF NOT EXISTS articles_rewritten_at_idx ON public.articles (rewritten_at) WHERE rewritten_at IS NULL;