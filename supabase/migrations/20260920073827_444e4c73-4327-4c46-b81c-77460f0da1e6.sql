ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS review_reason text;

UPDATE public.articles
SET review_reason = 'Contenido incompleto o contaminado durante la extracción'
WHERE id IN ('6a167447-2983-4d26-ba42-1b256bbb1ca0','5e4fb6d7-4442-4954-acf8-ddaa83d3007c');