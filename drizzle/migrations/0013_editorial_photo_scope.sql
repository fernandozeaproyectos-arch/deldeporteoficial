-- No implicit admin grants on registration. Existing memberships are untouched.
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO public.profiles(id,display_name,email,avatar_url)
 VALUES (NEW.id,coalesce(NEW.raw_user_meta_data->>'name',NEW.raw_user_meta_data->>'full_name',
   split_part(NEW.email,'@',1),''),NEW.email,NEW.raw_user_meta_data->>'avatar_url')
 ON CONFLICT(id) DO NOTHING;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC,anon,authenticated;

-- A signed access token may outlive logout. Fail closed for privileged requests.
CREATE FUNCTION app_private.editorial_session() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS (SELECT 1 FROM auth.sessions s WHERE s.user_id=auth.uid()
  AND s.id::text=(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session_id')
  AND (s.not_after IS NULL OR s.not_after>now()))
$$;
REVOKE ALL ON FUNCTION app_private.editorial_session() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION app_private.editorial_session() TO authenticated;
CREATE OR REPLACE FUNCTION app_private.editorial_access(roles_allowed text[]) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT app_private.editorial_session()
 AND EXISTS (SELECT FROM public.user_roles WHERE user_id=auth.uid() AND role::text=ANY(roles_allowed))
 AND NOT EXISTS (SELECT FROM public.user_roles WHERE user_id=auth.uid()
    AND (role::text='contributor') <> ('contributor'=ANY(roles_allowed)))
$$;
CREATE POLICY active_editorial_roles ON public.user_roles AS RESTRICTIVE FOR SELECT TO authenticated
 USING (app_private.editorial_session());
-- Apply the same session and mixed-role boundary to older policies (Instagram,
-- automation logs) and to server functions that read role rows directly.
CREATE OR REPLACE FUNCTION app_private.has_role(_user_id uuid,_role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT _user_id=auth.uid() AND app_private.editorial_access(ARRAY[_role::text])
$$;
ALTER POLICY active_editorial_roles ON public.user_roles USING (
 app_private.editorial_access('{admin,editor,redactor,fotografo}') OR app_private.editorial_access('{contributor}'));
CREATE POLICY active_editorial_profiles ON public.profiles AS RESTRICTIVE FOR ALL TO authenticated
 USING (app_private.editorial_session()) WITH CHECK (app_private.editorial_session());

CREATE TABLE public.article_photo_access (
 article_id uuid REFERENCES public.articles(id) ON DELETE CASCADE,
 photographer_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
 PRIMARY KEY(article_id,photographer_id)
);
ALTER TABLE public.article_photo_access ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.article_photo_access FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,DELETE ON public.article_photo_access TO authenticated;
CREATE POLICY manage_photo_access ON public.article_photo_access FOR ALL TO authenticated
 USING (app_private.editorial_access('{admin,editor}'))
 WITH CHECK (app_private.editorial_access('{admin,editor}'));
CREATE POLICY own_photo_access ON public.article_photo_access FOR SELECT TO authenticated
 USING (photographer_id=auth.uid() AND app_private.editorial_access('{fotografo}'));
ALTER POLICY article_read_boundary ON public.articles USING (
 status='published' OR app_private.editorial_access('{admin,editor,redactor}')
 OR (author_id=auth.uid() AND app_private.editorial_access('{contributor}'))
 OR (app_private.editorial_access('{fotografo}') AND EXISTS
   (SELECT 1 FROM public.article_photo_access a WHERE a.article_id=articles.id AND a.photographer_id=auth.uid()))
);

-- Original JPEGs are staged privately and never overwrite a CMS cover.
-- Bucket creado con la herramienta de almacenamiento; aquí solo se comprueba el resultado.
DO $chk$ BEGIN IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='editorial-private' AND NOT public AND file_size_limit=5242880 AND allowed_mime_types=ARRAY['image/jpeg']) THEN RAISE EXCEPTION 'editorial-private bucket mismatch'; END IF; END $chk$;
CREATE TABLE public.editorial_photos (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL, article_id uuid REFERENCES public.articles(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX editorial_photo_owner ON public.editorial_photos(owner_id,article_id);
ALTER TABLE public.editorial_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.editorial_photos FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.editorial_photos TO authenticated;
CREATE POLICY read_photos ON public.editorial_photos FOR SELECT TO authenticated
 USING (app_private.editorial_access('{admin,editor}') OR
  (owner_id=auth.uid() AND (app_private.editorial_access('{contributor}') OR app_private.editorial_access('{fotografo}'))));

-- Called with the user's JWT after server-side re-encoding and private upload.
-- Deletion unlinks first. No client can swap a file, submit an arbitrary path
-- or remove an object after the draft changes state.
CREATE FUNCTION public.change_editorial_photo(p_photo uuid,p_article uuid,p_remove boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); target uuid; state public.articles%ROWTYPE;
BEGIN
 IF NOT (app_private.editorial_access('{contributor}') OR app_private.editorial_access('{fotografo}'))
 THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(actor::text));
 IF p_remove THEN
   SELECT article_id INTO STRICT target FROM public.editorial_photos WHERE id=p_photo AND owner_id=actor FOR UPDATE;
 ELSE
   target:=p_article;
   IF NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='editorial-private' AND name=actor::text||'/'||p_photo::text||'.jpg')
     OR (SELECT count(*) FROM public.editorial_photos WHERE owner_id=actor)>=50
   THEN RAISE EXCEPTION 'Invalid photo or quota'; END IF;
 END IF;
 IF target IS NOT NULL THEN
   SELECT * INTO STRICT state FROM public.articles WHERE id=target FOR UPDATE;
   IF state.status<>'draft' OR state.approved_at IS NOT NULL THEN RAISE EXCEPTION 'Frozen'; END IF;
   IF app_private.editorial_access('{contributor}') THEN
     IF state.author_id IS DISTINCT FROM actor OR state.content_origin IS DISTINCT FROM 'correspondent'
      OR NOT state.is_original THEN RAISE EXCEPTION 'Forbidden'; END IF;
   ELSIF NOT EXISTS (SELECT 1 FROM public.article_photo_access WHERE article_id=target AND photographer_id=actor)
     THEN RAISE EXCEPTION 'Not assigned'; END IF;
 ELSIF NOT app_private.editorial_access('{fotografo}') THEN RAISE EXCEPTION 'Draft required';
 END IF;
 IF p_remove THEN
   DELETE FROM public.editorial_photos WHERE id=p_photo AND owner_id=actor;
 ELSE
   INSERT INTO public.editorial_photos(id,owner_id,article_id) VALUES(p_photo,actor,target);
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.change_editorial_photo(uuid,uuid,boolean) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.change_editorial_photo(uuid,uuid,boolean) TO authenticated;

ALTER POLICY editorial_image_insert ON storage.objects WITH CHECK (
 bucket_id <> 'article-images' OR (app_private.editorial_access('{admin,editor,redactor}') AND split_part(name,'/',1)=auth.uid()::text));
CREATE POLICY private_media_read ON storage.objects FOR SELECT TO authenticated
 USING (bucket_id='editorial-private' AND EXISTS (SELECT 1 FROM public.editorial_photos p WHERE
   name=p.owner_id::text||'/'||p.id::text||'.jpg'));
CREATE POLICY photo_read_boundary ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
 USING (CASE bucket_id
  WHEN 'editorial-private' THEN EXISTS (SELECT 1 FROM public.editorial_photos p WHERE
   name=p.owner_id::text||'/'||p.id::text||'.jpg')
  WHEN 'article-images' THEN app_private.editorial_access('{admin,editor,redactor}')
    OR (app_private.editorial_access('{fotografo}') AND split_part(name,'/',1)=auth.uid()::text)
  ELSE true END);
CREATE POLICY no_private_anonymous ON storage.objects AS RESTRICTIVE FOR ALL TO anon
 USING (bucket_id NOT IN ('editorial-private','article-images')) WITH CHECK (bucket_id NOT IN ('editorial-private','article-images'));
CREATE POLICY no_direct_upload ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (bucket_id<>'editorial-private');
CREATE POLICY no_direct_swap ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated
 USING (bucket_id<>'editorial-private') WITH CHECK (bucket_id<>'editorial-private');
CREATE POLICY no_direct_remove ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated USING (bucket_id<>'editorial-private');
NOTIFY pgrst,'reload schema';
