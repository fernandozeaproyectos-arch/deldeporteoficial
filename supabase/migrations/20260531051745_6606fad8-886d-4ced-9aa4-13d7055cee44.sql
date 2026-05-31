
CREATE TYPE public.article_category AS ENUM ('mundial-2026', 'champions', 'futbol', 'formula-1', 'historias');

CREATE TABLE public.articles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  content TEXT NOT NULL,
  category public.article_category NOT NULL,
  image_url TEXT,
  author TEXT NOT NULL DEFAULT 'Redacción DelDeporte',
  featured BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX articles_category_published_idx ON public.articles (category, published_at DESC);
CREATE INDEX articles_published_idx ON public.articles (published_at DESC);

GRANT SELECT ON public.articles TO anon, authenticated;
GRANT ALL ON public.articles TO service_role;

ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read articles"
  ON public.articles FOR SELECT
  TO anon, authenticated
  USING (true);
