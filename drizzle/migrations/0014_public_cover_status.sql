-- DIFERIDO al cierre de permisos (tras el deploy): GRANT SELECT (image_status) ON public.articles TO anon, authenticated;
-- Comprobación: la lectura actual de image_status se conserva sin ampliarse.
DO $chk$ BEGIN IF NOT has_column_privilege('anon','public.articles','image_status','SELECT') THEN RAISE EXCEPTION 'image_status not readable'; END IF; END $chk$;
