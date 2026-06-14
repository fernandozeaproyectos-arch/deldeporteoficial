
DO $$ BEGIN
  CREATE TYPE public.article_type AS ENUM (
    'breaking','live','cronica','entrevista','reportaje','opinion',
    'resultado','galeria','video','podcast','columna'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS article_type public.article_type NOT NULL DEFAULT 'breaking',
  ADD COLUMN IF NOT EXISTS gallery_images jsonb,
  ADD COLUMN IF NOT EXISTS video_url text,
  ADD COLUMN IF NOT EXISTS video_provider text,
  ADD COLUMN IF NOT EXISTS podcast_audio_url text,
  ADD COLUMN IF NOT EXISTS podcast_duration int,
  ADD COLUMN IF NOT EXISTS is_live boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS live_updates jsonb,
  ADD COLUMN IF NOT EXISTS reading_time int;

CREATE INDEX IF NOT EXISTS articles_article_type_idx ON public.articles(article_type);
CREATE INDEX IF NOT EXISTS articles_is_live_idx ON public.articles(is_live) WHERE is_live = true;
