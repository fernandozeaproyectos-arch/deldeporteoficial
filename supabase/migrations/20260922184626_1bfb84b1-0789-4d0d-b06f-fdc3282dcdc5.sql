ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS is_archive_recovery boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS archive_event_date date,
  ADD COLUMN IF NOT EXISTS source_published_at timestamptz;
CREATE INDEX IF NOT EXISTS articles_archive_recovery_idx ON public.articles (is_archive_recovery) WHERE is_archive_recovery;