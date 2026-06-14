
-- Enums
DO $$ BEGIN CREATE TYPE public.app_role AS ENUM ('admin','editor','redactor','fotografo'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.article_status AS ENUM ('draft','review','scheduled','published','archived'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.article_type AS ENUM ('breaking','live','cronica','entrevista','reportaje','opinion','resultado','galeria','video','podcast','columna'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Extensions
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT '',
  bio TEXT,
  avatar_url TEXT,
  twitter_url TEXT,
  linkedin_url TEXT,
  email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Profiles are public" ON public.profiles;
CREATE POLICY "Profiles are public" ON public.profiles FOR SELECT USING (true);
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid()=id) WITH CHECK (auth.uid()=id);
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid()=id);

-- user_roles
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can see their own roles" ON public.user_roles;
CREATE POLICY "Users can see their own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid()=user_id);

-- has_role
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

DROP POLICY IF EXISTS "Admins manage roles" ON public.user_roles;
CREATE POLICY "Admins manage roles" ON public.user_roles FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- update_updated_at_column
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path=public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- handle_new_user
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, email, avatar_url)
  VALUES (NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)),
    NEW.email, NEW.raw_user_meta_data->>'avatar_url')
  ON CONFLICT (id) DO NOTHING;

  IF NEW.email = 'contacto@deldeporte.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- articles extra columns
ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS status public.article_status NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS editor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS seo_title TEXT,
  ADD COLUMN IF NOT EXISTS seo_description TEXT,
  ADD COLUMN IF NOT EXISTS og_image TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS source TEXT,
  ADD COLUMN IF NOT EXISTS source_url TEXT,
  ADD COLUMN IF NOT EXISTS cover_fit TEXT NOT NULL DEFAULT 'cover',
  ADD COLUMN IF NOT EXISTS match_id TEXT,
  ADD COLUMN IF NOT EXISTS event_type TEXT,
  ADD COLUMN IF NOT EXISTS article_type public.article_type NOT NULL DEFAULT 'breaking',
  ADD COLUMN IF NOT EXISTS gallery_images JSONB,
  ADD COLUMN IF NOT EXISTS video_url TEXT,
  ADD COLUMN IF NOT EXISTS video_provider TEXT,
  ADD COLUMN IF NOT EXISTS podcast_audio_url TEXT,
  ADD COLUMN IF NOT EXISTS podcast_duration INT,
  ADD COLUMN IF NOT EXISTS is_live BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS live_updates JSONB,
  ADD COLUMN IF NOT EXISTS reading_time INT;

CREATE UNIQUE INDEX IF NOT EXISTS articles_source_url_unique ON public.articles(source_url) WHERE source_url IS NOT NULL;
CREATE INDEX IF NOT EXISTS articles_match_id_idx ON public.articles(match_id);
CREATE INDEX IF NOT EXISTS articles_article_type_idx ON public.articles(article_type);
CREATE INDEX IF NOT EXISTS articles_is_live_idx ON public.articles(is_live) WHERE is_live = true;

DROP TRIGGER IF EXISTS articles_updated_at ON public.articles;
CREATE TRIGGER articles_updated_at BEFORE UPDATE ON public.articles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- articles RLS (editorial)
DROP POLICY IF EXISTS "Public can read articles" ON public.articles;
DROP POLICY IF EXISTS "Public can read published articles" ON public.articles;
CREATE POLICY "Public can read published articles" ON public.articles FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS "Editorial staff can read all articles" ON public.articles;
CREATE POLICY "Editorial staff can read all articles" ON public.articles FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'editor') OR public.has_role(auth.uid(),'redactor') OR public.has_role(auth.uid(),'fotografo'));

DROP POLICY IF EXISTS "Redactors can insert articles" ON public.articles;
CREATE POLICY "Redactors can insert articles" ON public.articles FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'editor') OR public.has_role(auth.uid(),'redactor'));

DROP POLICY IF EXISTS "Authors edit own, editors edit all" ON public.articles;
CREATE POLICY "Authors edit own, editors edit all" ON public.articles FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'editor') OR (public.has_role(auth.uid(),'redactor') AND author_id = auth.uid()))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'editor') OR (public.has_role(auth.uid(),'redactor') AND author_id = auth.uid()));

DROP POLICY IF EXISTS "Admins and editors delete articles" ON public.articles;
CREATE POLICY "Admins and editors delete articles" ON public.articles FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'editor'));

GRANT INSERT, UPDATE, DELETE ON public.articles TO authenticated;

-- chat_messages media
ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS media JSONB;
ALTER TABLE public.chat_messages DROP CONSTRAINT IF EXISTS chat_messages_content_check;
ALTER TABLE public.chat_messages DROP CONSTRAINT IF EXISTS chat_messages_content_or_media_chk;
ALTER TABLE public.chat_messages ADD CONSTRAINT chat_messages_content_or_media_chk CHECK (char_length(content)<=500 AND (char_length(content)>0 OR media IS NOT NULL));
ALTER TABLE public.chat_messages ALTER COLUMN content SET DEFAULT '';
ALTER TABLE public.chat_messages REPLICA IDENTITY FULL;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='chat_messages') THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages';
  END IF;
END $$;

-- match_events / match_state
CREATE TABLE IF NOT EXISTS public.match_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id text NOT NULL,
  event_key text NOT NULL,
  event_type text NOT NULL,
  payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (match_id, event_key)
);
GRANT SELECT ON public.match_events TO anon, authenticated;
GRANT ALL ON public.match_events TO service_role;
ALTER TABLE public.match_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "match_events public read" ON public.match_events;
CREATE POLICY "match_events public read" ON public.match_events FOR SELECT TO public USING (true);

CREATE TABLE IF NOT EXISTS public.match_state (
  match_id text PRIMARY KEY,
  league text, home_name text, away_name text,
  home_score int NOT NULL DEFAULT 0,
  away_score int NOT NULL DEFAULT 0,
  state text, clock text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.match_state TO anon, authenticated;
GRANT ALL ON public.match_state TO service_role;
ALTER TABLE public.match_state ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "match_state public read" ON public.match_state;
CREATE POLICY "match_state public read" ON public.match_state FOR SELECT TO public USING (true);

-- app_secrets
CREATE TABLE IF NOT EXISTS public.app_secrets (
  key text PRIMARY KEY,
  value text NOT NULL,
  expires_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.app_secrets TO service_role;
ALTER TABLE public.app_secrets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "no public access to app_secrets" ON public.app_secrets;
CREATE POLICY "no public access to app_secrets" ON public.app_secrets FOR SELECT TO anon, authenticated USING (false);

-- Refresh chat personas
UPDATE public.chat_messages SET persona_id = NULL WHERE persona_id IS NOT NULL;
DELETE FROM public.chat_personas;
INSERT INTO public.chat_personas (handle, display_name, avatar_color, team, personality, is_bot, bio) VALUES
  ('juank_07','juank_07','#1a8a3d','Argentina','fanatico',false,'fan argento'),
  ('elpibe23','elpibe23','#0ea5e9','Argentina','reactivo',false,'pibe de barrio'),
  ('mati97','mati97','#7c3aed','Uruguay','hater',false,'todo le parece mal'),
  ('soyandres','soyandres','#c8102e','Colombia','apasionado',false,'cafetero'),
  ('lucasr','lucasr','#16a34a','Brasil','analista',false,'detalle tactico'),
  ('nachoo10','nachoo10','#f59e0b','Argentina','apasionado',false,'fan de messi'),
  ('tincho_uy','tincho_uy','#1e3a8a','Uruguay','polemico',false,'busca pelea'),
  ('camii_22','camii_22','#db2777','Mexico','reactivo',false,'sufre cada partido'),
  ('santii_ok','santii_ok','#0f766e','Espana','casual',false,'mira tranqui'),
  ('fede_mvd','fede_mvd','#7c3aed','Uruguay','apasionado',false,'celeste de corazon'),
  ('agus_98','agus_98','#e35305','Argentina','reactivo',false,'reacciona a todo'),
  ('elcholo_arg','elcholo_arg','#16a34a','Argentina','analista',false,'habla de sistemas'),
  ('martu_05','martu_05','#db2777','Colombia','casual',false,'opina poco pero firme'),
  ('rod_ok','rod_ok','#0ea5e9','Brasil','hater',false,'critica arbitros'),
  ('zurdoclub','zurdoclub','#1a8a3d','Mexico','fanatico',false,'fan futbol mexicano'),
  ('valenchu','valenchu','#c8102e','Chile','polemico',false,'polemiza siempre'),
  ('manu_dr','manu_dr','#f59e0b','Paraguay','casual',false,'fan tranqui'),
  ('pepe_77','pepe_77','#0f766e','Espana','experto',false,'mundiales y mundiales'),
  ('andy_g','andy_g','#7c3aed','EEUU','reactivo',false,'gringo enganchado'),
  ('joel_ec','joel_ec','#16a34a','Ecuador','apasionado',false,'apoya la tri'),
  ('bren_mty','bren_mty','#c8102e','Mexico','reactivo',false,'regio que sufre'),
  ('pauu_arg','pauu_arg','#0ea5e9','Argentina','casual',false,'mira con amigos'),
  ('sergi_bcn','sergi_bcn','#db2777','Espana','analista',false,'detalle tecnico'),
  ('cris_91','cris_91','#e35305','Portugal','fanatico',false,'cr7 forever'),
  ('lauu_uy','lauu_uy','#1e3a8a','Uruguay','reactivo',false,'grita los goles'),
  ('toni_ger','toni_ger','#f59e0b','Alemania','experto',false,'fan futbol aleman'),
  ('mati_brz','mati_brz','#16a34a','Brasil','apasionado',false,'samba y futbol'),
  ('fran_per','fran_per','#c8102e','Peru','polemico',false,'tiene una opinion'),
  ('despis_05','despis_05','#7c3aed',NULL,'despistado',false,'pregunta lo obvio'),
  ('DEPORTEBOT','DEPORTEBOT','#1a8a3d',NULL,'host',true,'moderador oficial')
ON CONFLICT (handle) DO NOTHING;

-- Active chat topic
UPDATE public.chat_topics SET is_active=false WHERE is_active=true;
INSERT INTO public.chat_topics (title, category, article_slug, is_active)
VALUES ('Mundial 2026', 'mundial-2026', NULL, true);

-- publish_scheduled_articles
CREATE OR REPLACE FUNCTION public.publish_scheduled_articles()
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
  UPDATE public.articles SET status='published', published_at=now()
  WHERE status='scheduled' AND scheduled_at <= now();
$$;
REVOKE EXECUTE ON FUNCTION public.publish_scheduled_articles() FROM PUBLIC, anon, authenticated;

-- Crons
DO $$
DECLARE jid bigint;
BEGIN
  FOR jid IN SELECT jobid FROM cron.job WHERE jobname IN ('publish-scheduled-articles','mundial-detect-events','mundial-ambient-chat') LOOP
    PERFORM cron.unschedule(jid);
  END LOOP;
END $$;

SELECT cron.schedule('publish-scheduled-articles','* * * * *',$$SELECT public.publish_scheduled_articles();$$);

SELECT cron.schedule('mundial-detect-events','* * * * *', $cmd$
  SELECT net.http_post(
    url := 'https://project--846ae50b-798c-4b04-8246-0c61e748f57d.lovable.app/api/public/hooks/detect-events',
    headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb);
$cmd$);

SELECT cron.schedule('mundial-ambient-chat','*/3 * * * *', $cmd$
  SELECT net.http_post(
    url := 'https://project--846ae50b-798c-4b04-8246-0c61e748f57d.lovable.app/api/public/hooks/generate-chat',
    headers := '{"Content-Type":"application/json"}'::jsonb, body := '{"mode":"ambient"}'::jsonb);
$cmd$);

-- Grant admin role to existing admin user if present
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role FROM auth.users WHERE email='contacto@deldeporte.com'
ON CONFLICT (user_id, role) DO NOTHING;
