ALTER TABLE public.bureaus ADD COLUMN IF NOT EXISTS portrait_y smallint
  CHECK (portrait_y BETWEEN 0 AND 100);
NOTIFY pgrst, 'reload schema';
