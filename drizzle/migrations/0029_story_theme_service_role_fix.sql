-- Correct the story selection trigger without changing grants, RLS or article data.
-- SQL boolean expressions are planned together. A service_role write must not
-- even plan a call to the authenticated-only editorial_access helper.
CREATE OR REPLACE FUNCTION app_private.guard_story_theme() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path TO '' AS $$
DECLARE changed boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    changed := NEW.story_theme IS NOT NULL;
  ELSE
    changed := NEW.story_theme IS DISTINCT FROM OLD.story_theme;
  END IF;

  IF changed THEN
    IF current_user = 'anon' THEN
      RAISE EXCEPTION 'Forbidden story selection' USING ERRCODE = '42501';
    ELSIF current_user = 'authenticated' THEN
      IF NOT app_private.editorial_access('{admin,editor}') THEN
        RAISE EXCEPTION 'Forbidden story selection' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  IF NEW.story_theme IS NOT NULL AND (COALESCE(NEW.needs_source_review, false)
      OR COALESCE(btrim(NEW.review_reason), '') <> '') THEN
    IF changed THEN
      RAISE EXCEPTION 'Story selection requires verified content';
    END IF;
    NEW.story_theme := NULL;
  END IF;
  RETURN NEW;
END $$;
