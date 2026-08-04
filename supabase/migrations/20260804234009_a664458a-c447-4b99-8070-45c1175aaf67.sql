CREATE SCHEMA IF NOT EXISTS app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC;
GRANT USAGE ON SCHEMA app_private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION app_private.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT (auth.uid() IS NULL OR _user_id = auth.uid())
     AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$function$;

REVOKE ALL ON FUNCTION app_private.has_role(uuid, public.app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_private.has_role(uuid, public.app_role) TO authenticated, service_role;

-- user_roles
DROP POLICY IF EXISTS "Admins manage roles" ON public.user_roles;
CREATE POLICY "Admins manage roles" ON public.user_roles
FOR ALL TO authenticated
USING (app_private.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (app_private.has_role(auth.uid(), 'admin'::public.app_role));

-- articles
DROP POLICY IF EXISTS "Editorial staff can read all articles" ON public.articles;
CREATE POLICY "Editorial staff can read all articles" ON public.articles
FOR SELECT TO authenticated
USING (app_private.has_role(auth.uid(), 'admin') OR app_private.has_role(auth.uid(), 'editor') OR app_private.has_role(auth.uid(), 'redactor') OR app_private.has_role(auth.uid(), 'fotografo'));

DROP POLICY IF EXISTS "Redactors can insert articles" ON public.articles;
CREATE POLICY "Redactors can insert articles" ON public.articles
FOR INSERT TO authenticated
WITH CHECK (app_private.has_role(auth.uid(), 'admin') OR app_private.has_role(auth.uid(), 'editor') OR app_private.has_role(auth.uid(), 'redactor'));

DROP POLICY IF EXISTS "Authors edit own, editors edit all" ON public.articles;
CREATE POLICY "Authors edit own, editors edit all" ON public.articles
FOR UPDATE TO authenticated
USING (app_private.has_role(auth.uid(), 'admin') OR app_private.has_role(auth.uid(), 'editor') OR (app_private.has_role(auth.uid(), 'redactor') AND author_id = auth.uid()))
WITH CHECK (app_private.has_role(auth.uid(), 'admin') OR app_private.has_role(auth.uid(), 'editor') OR (app_private.has_role(auth.uid(), 'redactor') AND author_id = auth.uid()));

DROP POLICY IF EXISTS "Admins and editors delete articles" ON public.articles;
CREATE POLICY "Admins and editors delete articles" ON public.articles
FOR DELETE TO authenticated
USING (app_private.has_role(auth.uid(), 'admin') OR app_private.has_role(auth.uid(), 'editor'));

-- ig_posts
DROP POLICY IF EXISTS "Staff can read ig_posts" ON public.ig_posts;
CREATE POLICY "Staff can read ig_posts" ON public.ig_posts
FOR SELECT TO authenticated
USING (app_private.has_role(auth.uid(), 'admin') OR app_private.has_role(auth.uid(), 'editor'));

DROP FUNCTION IF EXISTS public.has_role(uuid, public.app_role);