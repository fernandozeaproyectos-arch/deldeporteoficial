-- 1) has_role: evita que un usuario firmado consulte roles ajenos.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT (auth.uid() IS NULL OR _user_id = auth.uid())
     AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$function$;

-- 2) ig_posts: lectura solo staff, escritura solo servidor.
GRANT SELECT ON public.ig_posts TO authenticated;
GRANT ALL ON public.ig_posts TO service_role;

DROP POLICY IF EXISTS "Staff can read ig_posts" ON public.ig_posts;
CREATE POLICY "Staff can read ig_posts" ON public.ig_posts
FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'editor'::app_role));

DROP POLICY IF EXISTS "ig_posts server-only writes" ON public.ig_posts;
CREATE POLICY "ig_posts server-only writes" ON public.ig_posts
AS RESTRICTIVE FOR ALL TO anon, authenticated
USING (false) WITH CHECK (false);

-- 3) match_state / match_events: lectura pública, escritura solo servidor.
GRANT SELECT ON public.match_state TO anon, authenticated;
GRANT ALL ON public.match_state TO service_role;
GRANT SELECT ON public.match_events TO anon, authenticated;
GRANT ALL ON public.match_events TO service_role;

DROP POLICY IF EXISTS "match_state server-only writes" ON public.match_state;
CREATE POLICY "match_state server-only writes" ON public.match_state
AS RESTRICTIVE FOR ALL TO anon, authenticated
USING (true) WITH CHECK (false);

DROP POLICY IF EXISTS "match_events server-only writes" ON public.match_events;
CREATE POLICY "match_events server-only writes" ON public.match_events
AS RESTRICTIVE FOR ALL TO anon, authenticated
USING (true) WITH CHECK (false);