-- NULL origin means unclassified legacy content. Do not infer historical authors.
ALTER TABLE public.articles
  ADD COLUMN created_by uuid,
  ADD COLUMN approved_by uuid,
  ADD COLUMN approved_at timestamptz,
  ADD COLUMN content_origin text CHECK (content_origin IN ('automated','newsroom','correspondent','other')),
  ADD COLUMN is_original boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT correspondent_original CHECK (content_origin IS DISTINCT FROM 'correspondent' OR is_original);

CREATE TABLE app_private.author_changes (
  article_id uuid NOT NULL, previous_author uuid, next_author uuid NOT NULL,
  previous_signature text NOT NULL, next_signature text NOT NULL,
  actor uuid NOT NULL, reason text NOT NULL, changed_at timestamptz DEFAULT now() NOT NULL
);
REVOKE ALL ON app_private.author_changes FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE app_private.author_changes ENABLE ROW LEVEL SECURITY;

-- Only the authenticated principal's roles are inspected.
CREATE FUNCTION app_private.editorial_access(roles_allowed text[]) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT EXISTS (SELECT FROM public.user_roles WHERE user_id=auth.uid() AND role::text=ANY(roles_allowed))
 AND NOT EXISTS (SELECT FROM public.user_roles WHERE user_id=auth.uid()
    AND (role::text='contributor') <> ('contributor'=ANY(roles_allowed)))
$$;
REVOKE ALL ON FUNCTION app_private.editorial_access(text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_private.editorial_access(text[]) TO authenticated;

ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
-- DIFERIDO al cierre de permisos (tras el deploy): REVOKE ALL ON public.articles FROM PUBLIC, anon, authenticated;
-- DIFERIDO al cierre de permisos (tras el deploy): GRANT SELECT (id,slug,title,excerpt,content,category,image_url,author,featured,published_at,updated_at,source,source_url,cover_fit,article_type,gallery_images,video_url,video_provider,podcast_audio_url,podcast_duration,is_live,live_updates,reading_time,is_archive_recovery,archive_event_date,source_published_at,content_modified_at,image_credit,image_caption,seo_title,seo_description,og_image,status,is_original) ON public.articles TO anon,authenticated;
GRANT INSERT,UPDATE,DELETE ON public.articles TO authenticated;
REVOKE ALL ON public.user_roles,public.profiles FROM anon, PUBLIC;
CREATE POLICY role_read_boundary ON public.user_roles AS RESTRICTIVE FOR SELECT TO authenticated
 USING (user_id=auth.uid() OR app_private.editorial_access('{admin}'));
CREATE POLICY profile_boundary ON public.profiles AS RESTRICTIVE FOR ALL TO authenticated
 USING (id=auth.uid()) WITH CHECK (id=auth.uid());
CREATE POLICY public_article_boundary ON public.articles AS RESTRICTIVE FOR SELECT TO anon
 USING (status='published');
CREATE POLICY contributor_reads ON public.articles FOR SELECT TO authenticated
 USING (author_id=auth.uid() AND app_private.editorial_access('{contributor}'));
CREATE POLICY article_read_boundary ON public.articles AS RESTRICTIVE FOR SELECT TO authenticated
 USING (status='published' OR app_private.editorial_access('{admin,editor,redactor,fotografo}')
 OR (author_id=auth.uid() AND app_private.editorial_access('{contributor}')));

-- Restrictive policies intersect all legacy permissive policies.
CREATE POLICY article_insert_boundary ON public.articles AS RESTRICTIVE FOR INSERT TO authenticated
 WITH CHECK (app_private.editorial_access('{admin,editor,redactor}'));
CREATE POLICY article_update_boundary ON public.articles AS RESTRICTIVE FOR UPDATE TO authenticated
 USING (app_private.editorial_access('{admin,editor}') OR
 (app_private.editorial_access('{redactor}') AND author_id=auth.uid() AND status IN ('draft','review') AND NOT is_original AND approved_at IS NULL))
 WITH CHECK (app_private.editorial_access('{admin,editor}') OR
 (app_private.editorial_access('{redactor}') AND author_id=auth.uid() AND status IN ('draft','review') AND NOT is_original AND approved_at IS NULL));
CREATE POLICY article_delete_boundary ON public.articles AS RESTRICTIVE FOR DELETE TO authenticated
 USING (app_private.editorial_access('{admin,editor}'));

-- Invoker trigger. Definer RPCs below only write fixed columns. The scheduled
-- publisher runs as its owner and retains the approving editor's identity.
CREATE FUNCTION app_private.guard_article() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE publisher boolean;
BEGIN
 IF current_user='service_role' THEN
   IF TG_OP <> 'INSERT' AND OLD.is_original THEN RAISE EXCEPTION 'Protected original'; END IF;
   IF TG_OP='DELETE' THEN RETURN OLD; END IF;
   IF NEW.is_original OR (TG_OP='UPDATE' AND
     (NEW.author_id,NEW.author,NEW.created_by,NEW.content_origin,NEW.approved_by,NEW.approved_at)
     IS DISTINCT FROM (OLD.author_id,OLD.author,OLD.created_by,OLD.content_origin,OLD.approved_by,OLD.approved_at))
     THEN RAISE EXCEPTION 'Protected attribution'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 IF current_user <> 'authenticated' THEN RETURN NEW; END IF;
 publisher := app_private.editorial_access('{admin,editor}');
 IF TG_OP='INSERT' THEN
   IF NEW.author_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Invalid author'; END IF;
   NEW.created_by:=auth.uid(); NEW.content_origin:='newsroom'; NEW.is_original:=false;
   NEW.approved_at:=NULL; NEW.approved_by:=NULL; NEW.editor_id:=NULL;
   IF NOT publisher THEN NEW.author:='Redacción DelDeporte'; END IF;
 ELSE
   IF (NEW.author_id,NEW.author,NEW.created_by,NEW.content_origin,NEW.is_original,NEW.approved_by,NEW.approved_at,NEW.id)
    IS DISTINCT FROM (OLD.author_id,OLD.author,OLD.created_by,OLD.content_origin,OLD.is_original,OLD.approved_by,OLD.approved_at,OLD.id)
    THEN RAISE EXCEPTION 'Protected attribution'; END IF;
   IF OLD.status='published' AND NEW.status='published' THEN NEW.published_at:=OLD.published_at; END IF;
 END IF;
 IF NOT publisher THEN
   IF NEW.status NOT IN ('draft','review') OR NEW.scheduled_at IS NOT NULL OR NEW.featured
     OR NEW.editor_id IS DISTINCT FROM OLD.editor_id THEN RAISE EXCEPTION 'Forbidden transition'; END IF;
 ELSE
   NEW.editor_id:=auth.uid();
   IF NEW.status IN ('scheduled','published') AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
     IF NEW.status='scheduled' AND NEW.scheduled_at IS NULL THEN RAISE EXCEPTION 'Missing schedule'; END IF;
     NEW.approved_by:=auth.uid(); NEW.approved_at:=now();
   END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_private.guard_article() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER editorial_guard BEFORE INSERT OR UPDATE OR DELETE ON public.articles
 FOR EACH ROW EXECUTE FUNCTION app_private.guard_article();

CREATE FUNCTION public.reassign_article(p_id uuid,p_author uuid,p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE prior public.articles%ROWTYPE; signature text;
BEGIN
 IF NOT app_private.editorial_access('{admin,editor}') OR coalesce(length(trim(p_reason)),0)<5
 THEN RAISE EXCEPTION 'Forbidden'; END IF;
 SELECT * INTO STRICT prior FROM public.articles WHERE id=p_id FOR UPDATE;
 SELECT display_name INTO STRICT signature FROM public.profiles WHERE id=p_author AND trim(display_name)<>'';
 IF prior.author_id=p_author THEN RAISE EXCEPTION 'Same author'; END IF;
 INSERT INTO app_private.author_changes(article_id,previous_author,next_author,previous_signature,next_signature,actor,reason)
 VALUES (p_id,prior.author_id,p_author,prior.author,signature,auth.uid(),p_reason);
 UPDATE public.articles SET author_id=p_author,author=signature,editor_id=auth.uid() WHERE id=p_id;
END $$;

-- A contributor never receives direct table write privileges via an RLS policy.
CREATE FUNCTION public.save_submission(p_id uuid,p_title text,p_excerpt text,p_content text,
 p_category public.article_category,p_submit boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result uuid; signature text;
BEGIN
 IF NOT app_private.editorial_access('{contributor}') OR coalesce(length(trim(p_title)),0) NOT BETWEEN 3 AND 220
 OR coalesce(length(p_content),0) NOT BETWEEN 1 AND 100000 OR coalesce(length(p_excerpt),0)>500
 THEN RAISE EXCEPTION 'Forbidden or invalid submission'; END IF;
 IF p_id IS NULL THEN
   IF p_submit THEN RAISE EXCEPTION 'Draft required'; END IF;
   SELECT display_name INTO STRICT signature FROM public.profiles WHERE id=auth.uid();
   INSERT INTO public.articles(title,slug,excerpt,content,category,article_type,status,author_id,author,created_by,content_origin,is_original)
   VALUES (p_title,'original-'||gen_random_uuid(),p_excerpt,p_content,p_category,'noticia','draft',auth.uid(),signature,auth.uid(),'correspondent',true)
   RETURNING id INTO result;
 ELSE
   UPDATE public.articles SET title=p_title,excerpt=p_excerpt,content=p_content,category=p_category,
     status=CASE WHEN p_submit THEN 'review'::public.article_status ELSE 'draft'::public.article_status END
   WHERE id=p_id AND author_id=auth.uid() AND status='draft' AND approved_at IS NULL
     AND content_origin='correspondent' AND is_original RETURNING id INTO result;
 END IF;
 IF result IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.save_submission(uuid,text,text,text,public.article_category,boolean), public.reassign_article(uuid,uuid,text) FROM PUBLIC, anon,service_role;
GRANT EXECUTE ON FUNCTION public.save_submission(uuid,text,text,text,public.article_category,boolean), public.reassign_article(uuid,uuid,text) TO authenticated;

CREATE POLICY editorial_image_insert ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
 WITH CHECK (bucket_id <> 'article-images' OR (app_private.editorial_access('{admin,editor,redactor,fotografo}') AND split_part(name,'/',1)=auth.uid()::text));
CREATE POLICY editorial_image_update ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated
 USING (bucket_id <> 'article-images' OR app_private.editorial_access('{admin,editor}'))
 WITH CHECK (bucket_id <> 'article-images' OR app_private.editorial_access('{admin,editor}'));
CREATE POLICY editorial_image_delete ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated
 USING (bucket_id <> 'article-images' OR app_private.editorial_access('{admin,editor}'));

-- The CMS resolves invitations/role assignments by profile email.
REVOKE INSERT,UPDATE ON public.profiles FROM PUBLIC, authenticated;
GRANT UPDATE (display_name,avatar_url,bio,twitter_url,linkedin_url) ON public.profiles TO authenticated;
GRANT INSERT (id,display_name,avatar_url,bio,twitter_url,linkedin_url) ON public.profiles TO authenticated;
REVOKE ALL ON public.app_secrets FROM PUBLIC,anon,authenticated;
REVOKE INSERT,UPDATE,DELETE,TRUNCATE ON public.user_roles FROM PUBLIC,authenticated;
-- Role operations use the existing admin-only server functions.

-- The public article projection intentionally omits author_id. Return only
-- the caller's own submissions, even when other authors have public articles.
CREATE FUNCTION public.my_submissions() RETURNS TABLE (
 id uuid, slug text, title text, excerpt text, content text,
 category public.article_category, status public.article_status
) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT a.id,a.slug,a.title,a.excerpt,a.content,a.category,a.status
 FROM public.articles a
 WHERE app_private.editorial_access('{contributor}') AND a.author_id=auth.uid()
 ORDER BY a.updated_at DESC LIMIT 100
$$;
REVOKE ALL ON FUNCTION public.my_submissions() FROM PUBLIC, anon,service_role;
GRANT EXECUTE ON FUNCTION public.my_submissions() TO authenticated;
