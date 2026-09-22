DO $$
BEGIN
  ALTER TYPE public.article_type ADD VALUE IF NOT EXISTS 'noticia';
END
$$;