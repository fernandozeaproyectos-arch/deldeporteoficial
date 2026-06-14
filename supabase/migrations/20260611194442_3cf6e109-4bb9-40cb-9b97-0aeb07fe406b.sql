ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS match_id text;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS event_type text;
CREATE INDEX IF NOT EXISTS articles_match_id_idx ON public.articles(match_id);