
-- Articles
CREATE TYPE public.article_category AS ENUM ('mundial-2026', 'futbol', 'formula-1', 'historias', 'nba', 'tenis', 'nfl', 'motogp');

CREATE TABLE public.articles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  content TEXT NOT NULL,
  category public.article_category NOT NULL,
  image_url TEXT,
  author TEXT NOT NULL DEFAULT 'Redacción DelDeporte',
  featured BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX articles_category_published_idx ON public.articles (category, published_at DESC);
CREATE INDEX articles_published_idx ON public.articles (published_at DESC);

GRANT SELECT ON public.articles TO anon, authenticated;
GRANT ALL ON public.articles TO service_role;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read articles" ON public.articles FOR SELECT TO anon, authenticated USING (true);

-- Chat personas
CREATE TABLE public.chat_personas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  handle text NOT NULL UNIQUE,
  display_name text NOT NULL,
  avatar_color text NOT NULL DEFAULT '#1a8a3d',
  team text,
  personality text NOT NULL,
  is_bot boolean NOT NULL DEFAULT false,
  bio text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.chat_personas TO anon, authenticated;
GRANT ALL ON public.chat_personas TO service_role;
ALTER TABLE public.chat_personas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Personas are public readable" ON public.chat_personas FOR SELECT USING (true);

-- Chat topics
CREATE TABLE public.chat_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text,
  article_slug text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.chat_topics TO anon, authenticated;
GRANT ALL ON public.chat_topics TO service_role;
ALTER TABLE public.chat_topics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Topics are public readable" ON public.chat_topics FOR SELECT USING (true);
CREATE INDEX chat_topics_active_idx ON public.chat_topics (is_active, created_at DESC);

-- Chat messages
CREATE TYPE public.chat_author_type AS ENUM ('user', 'ai', 'bot');

CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  persona_id uuid REFERENCES public.chat_personas(id) ON DELETE SET NULL,
  author_type public.chat_author_type NOT NULL,
  author_name text NOT NULL,
  author_color text NOT NULL DEFAULT '#1a8a3d',
  team text,
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 500),
  reply_to uuid REFERENCES public.chat_messages(id) ON DELETE SET NULL,
  topic_id uuid REFERENCES public.chat_topics(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.chat_messages TO anon, authenticated;
GRANT INSERT ON public.chat_messages TO authenticated;
GRANT ALL ON public.chat_messages TO service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Messages public readable" ON public.chat_messages FOR SELECT USING (true);
CREATE POLICY "Authenticated insert own messages"
  ON public.chat_messages FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND author_type = 'user'
    AND persona_id IS NULL
  );
CREATE POLICY "Deny anon inserts on chat messages"
  ON public.chat_messages AS RESTRICTIVE FOR INSERT TO anon WITH CHECK (false);
CREATE INDEX chat_messages_recent_idx ON public.chat_messages (created_at DESC);

ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;

-- Seed personas
INSERT INTO public.chat_personas (handle, display_name, avatar_color, team, personality, is_bot, bio) VALUES
  ('DEPORTEBOT', 'DEPORTEBOT', '#1a8a3d', NULL, 'host', true, 'Moderador oficial · lanza preguntas, encuestas y resúmenes'),
  ('ChivaDeCorazon', 'ChivaDeCorazón', '#c8102e', 'Chivas', 'apasionado', false, 'Rojiblanco hasta la médula'),
  ('AzulcremaMX', 'AzulcremaMX', '#ffd400', 'América', 'polemico', false, 'América campeón siempre'),
  ('ZonaGol', 'ZonaGol', '#1e3a8a', NULL, 'analista', false, 'Estadísticas, tácticas y datos duros'),
  ('Tactico21', 'Táctico21', '#0ea5e9', NULL, 'experto', false, 'Lectura de partido y pizarrón'),
  ('FanNBA24', 'FanNBA24', '#e35305', 'Lakers', 'apasionado', false, 'NBA 24/7'),
  ('DebateDeportivo', 'DebateDeportivo', '#7c3aed', NULL, 'critico', false, 'Sin pelos en la lengua'),
  ('FutbolTotal', 'FútbolTotal', '#16a34a', NULL, 'optimista', false, 'Siempre el lado bueno'),
  ('PaddockF1', 'PaddockF1', '#dc2626', 'Ferrari', 'experto', false, 'Pista, motores y estrategia'),
  ('TenisProMX', 'TenisProMX', '#84cc16', NULL, 'casual', false, 'Tenis para todos'),
  ('GringoNFL', 'GringoNFL', '#0f172a', NULL, 'analista', false, 'Football, jugadas y playoffs'),
  ('LaGradaTW', 'LaGrada', '#f59e0b', NULL, 'polemico', false, 'Lo que la grada piensa');

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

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
CREATE POLICY "match_events public read" ON public.match_events FOR SELECT TO public USING (true);

CREATE TABLE IF NOT EXISTS public.match_state (
  match_id text PRIMARY KEY,
  league text,
  home_name text,
  away_name text,
  home_score int NOT NULL DEFAULT 0,
  away_score int NOT NULL DEFAULT 0,
  state text,
  clock text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.match_state TO anon, authenticated;
GRANT ALL ON public.match_state TO service_role;
ALTER TABLE public.match_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "match_state public read" ON public.match_state FOR SELECT TO public USING (true);

UPDATE public.chat_messages SET persona_id = NULL WHERE persona_id IS NOT NULL;
DELETE FROM public.chat_personas;

INSERT INTO public.chat_personas (handle, display_name, avatar_color, team, personality, is_bot, bio) VALUES
  ('juank_07',     'juank_07',     '#1a8a3d', 'Argentina', 'fanatico',  false, 'fan argento'),
  ('elpibe23',     'elpibe23',     '#0ea5e9', 'Argentina', 'reactivo',  false, 'pibe de barrio'),
  ('mati97',       'mati97',       '#7c3aed', 'Uruguay',   'hater',     false, 'todo le parece mal'),
  ('soyandres',    'soyandres',    '#c8102e', 'Colombia',  'apasionado',false, 'cafetero'),
  ('lucasr',       'lucasr',       '#16a34a', 'Brasil',    'analista',  false, 'detalle tactico'),
  ('nachoo10',     'nachoo10',     '#f59e0b', 'Argentina', 'apasionado',false, 'fan de messi'),
  ('tincho_uy',    'tincho_uy',    '#1e3a8a', 'Uruguay',   'polemico',  false, 'busca pelea'),
  ('camii_22',     'camii_22',     '#db2777', 'Mexico',    'reactivo',  false, 'sufre cada partido'),
  ('santii_ok',    'santii_ok',    '#0f766e', 'Espana',    'casual',    false, 'mira tranqui'),
  ('fede_mvd',     'fede_mvd',     '#7c3aed', 'Uruguay',   'apasionado',false, 'celeste de corazon'),
  ('agus_98',      'agus_98',      '#e35305', 'Argentina', 'reactivo',  false, 'reacciona a todo'),
  ('elcholo_arg',  'elcholo_arg',  '#16a34a', 'Argentina', 'analista',  false, 'habla de sistemas'),
  ('martu_05',     'martu_05',     '#db2777', 'Colombia',  'casual',    false, 'opina poco pero firme'),
  ('rod_ok',       'rod_ok',       '#0ea5e9', 'Brasil',    'hater',     false, 'critica arbitros'),
  ('zurdoclub',    'zurdoclub',    '#1a8a3d', 'Mexico',    'fanatico',  false, 'fan futbol mexicano'),
  ('valenchu',     'valenchu',     '#c8102e', 'Chile',     'polemico',  false, 'polemiza siempre'),
  ('manu_dr',      'manu_dr',      '#f59e0b', 'Paraguay',  'casual',    false, 'fan tranqui'),
  ('pepe_77',      'pepe_77',      '#0f766e', 'Espana',    'experto',   false, 'mundiales y mundiales'),
  ('andy_g',       'andy_g',       '#7c3aed', 'EEUU',      'reactivo',  false, 'gringo enganchado'),
  ('joel_ec',      'joel_ec',      '#16a34a', 'Ecuador',   'apasionado',false, 'apoya la tri'),
  ('bren_mty',     'bren_mty',     '#c8102e', 'Mexico',    'reactivo',  false, 'regio que sufre'),
  ('pauu_arg',     'pauu_arg',     '#0ea5e9', 'Argentina', 'casual',    false, 'mira con amigos'),
  ('sergi_bcn',    'sergi_bcn',    '#db2777', 'Espana',    'analista',  false, 'detalle tecnico'),
  ('cris_91',      'cris_91',      '#e35305', 'Portugal',  'fanatico',  false, 'cr7 forever'),
  ('lauu_uy',      'lauu_uy',      '#1e3a8a', 'Uruguay',   'reactivo',  false, 'grita los goles'),
  ('toni_ger',     'toni_ger',     '#f59e0b', 'Alemania',  'experto',   false, 'fan futbol aleman'),
  ('mati_brz',     'mati_brz',     '#16a34a', 'Brasil',    'apasionado',false, 'samba y futbol'),
  ('fran_per',     'fran_per',     '#c8102e', 'Peru',      'polemico',  false, 'tiene una opinion'),
  ('despis_05',    'despis_05',    '#7c3aed', NULL,        'despistado',false, 'pregunta lo obvio'),
  ('DEPORTEBOT',   'DEPORTEBOT',   '#1a8a3d', NULL,        'host',      true,  'moderador oficial');

DO $$
DECLARE jid bigint;
BEGIN
  FOR jid IN SELECT jobid FROM cron.job WHERE jobname IN ('mundial-detect-events','mundial-ambient-chat') LOOP
    PERFORM cron.unschedule(jid);
  END LOOP;
END $$;

SELECT cron.schedule(
  'mundial-detect-events',
  '* * * * *',
  $cmd$
  SELECT net.http_post(
    url := 'https://project--ed3169c0-5ad6-4afa-92b1-d44e744be0aa.lovable.app/api/public/hooks/detect-events',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := '{}'::jsonb
  );
  $cmd$
);

SELECT cron.schedule(
  'mundial-ambient-chat',
  '*/3 * * * *',
  $cmd$
  SELECT net.http_post(
    url := 'https://project--ed3169c0-5ad6-4afa-92b1-d44e744be0aa.lovable.app/api/public/hooks/generate-chat',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := '{"mode":"ambient"}'::jsonb
  );
  $cmd$
);
-- Allow stickers/GIFs in chat messages
ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS media jsonb;

-- Allow empty content when media is attached
ALTER TABLE public.chat_messages
  DROP CONSTRAINT IF EXISTS chat_messages_content_check;

ALTER TABLE public.chat_messages
  ADD CONSTRAINT chat_messages_content_or_media_chk
  CHECK (
    char_length(content) <= 500
    AND (char_length(content) > 0 OR media IS NOT NULL)
  );

ALTER TABLE public.chat_messages
  ALTER COLUMN content SET DEFAULT '';
-- Pin chat topic to Mundial 2026
UPDATE public.chat_topics SET is_active = false WHERE is_active = true;

INSERT INTO public.chat_topics (title, category, article_slug, is_active)
VALUES ('Mundial 2026: vívelo en directo con la afición', 'mundial-2026', NULL, true);
UPDATE public.chat_topics SET is_active = false WHERE is_active = true;
INSERT INTO public.chat_topics (title, category, article_slug, is_active)
VALUES ('Mundial 2026', 'mundial-2026', NULL, true);ALTER TABLE public.chat_messages REPLICA IDENTITY FULL;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_messages'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages';
  END IF;
END $$;ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS media jsonb;

ALTER TABLE public.chat_messages
  DROP CONSTRAINT IF EXISTS chat_messages_content_check;

ALTER TABLE public.chat_messages
  DROP CONSTRAINT IF EXISTS chat_messages_content_or_media_chk;

ALTER TABLE public.chat_messages
  ADD CONSTRAINT chat_messages_content_or_media_chk
  CHECK (
    char_length(content) <= 500
    AND (char_length(content) > 0 OR media IS NOT NULL)
  );

ALTER TABLE public.chat_messages
  ALTER COLUMN content SET DEFAULT '';ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS source text,
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS cover_fit text NOT NULL DEFAULT 'cover';

CREATE UNIQUE INDEX IF NOT EXISTS articles_source_url_unique
  ON public.articles (source_url)
  WHERE source_url IS NOT NULL;CREATE POLICY "Public read ig-covers" ON storage.objects FOR SELECT TO public USING (bucket_id = 'ig-covers');DROP POLICY IF EXISTS "Public read ig-covers" ON storage.objects;ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS match_id text;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS event_type text;
CREATE INDEX IF NOT EXISTS articles_match_id_idx ON public.articles(match_id);
CREATE TABLE public.app_secrets (
  key text PRIMARY KEY,
  value text NOT NULL,
  expires_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.app_secrets TO service_role;

ALTER TABLE public.app_secrets ENABLE ROW LEVEL SECURITY;

-- Deny everyone except service_role (which bypasses RLS)
CREATE POLICY "no public access to app_secrets"
ON public.app_secrets
FOR SELECT
TO anon, authenticated
USING (false);

DO $$ BEGIN
  CREATE TYPE public.article_type AS ENUM (
    'breaking','live','cronica','entrevista','reportaje','opinion',
    'resultado','galeria','video','podcast','columna'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS article_type public.article_type NOT NULL DEFAULT 'breaking',
  ADD COLUMN IF NOT EXISTS gallery_images jsonb,
  ADD COLUMN IF NOT EXISTS video_url text,
  ADD COLUMN IF NOT EXISTS video_provider text,
  ADD COLUMN IF NOT EXISTS podcast_audio_url text,
  ADD COLUMN IF NOT EXISTS podcast_duration int,
  ADD COLUMN IF NOT EXISTS is_live boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS live_updates jsonb,
  ADD COLUMN IF NOT EXISTS reading_time int;

CREATE INDEX IF NOT EXISTS articles_article_type_idx ON public.articles(article_type);
CREATE INDEX IF NOT EXISTS articles_is_live_idx ON public.articles(is_live) WHERE is_live = true;

CREATE TYPE public.app_role AS ENUM ('admin','editor','redactor','fotografo');
CREATE TYPE public.article_status AS ENUM ('draft','review','scheduled','published','archived');

CREATE TABLE public.profiles (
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
CREATE POLICY "Profiles are public" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can see their own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "Admins manage roles" ON public.user_roles FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, email, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)),
    NEW.email,
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

ALTER TABLE public.articles
  ADD COLUMN status public.article_status NOT NULL DEFAULT 'published',
  ADD COLUMN scheduled_at TIMESTAMPTZ,
  ADD COLUMN author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN editor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN seo_title TEXT,
  ADD COLUMN seo_description TEXT,
  ADD COLUMN og_image TEXT,
  ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE TRIGGER articles_updated_at BEFORE UPDATE ON public.articles
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP POLICY IF EXISTS "Public can read articles" ON public.articles;
CREATE POLICY "Public can read published articles" ON public.articles
  FOR SELECT USING (status = 'published');

CREATE POLICY "Editorial staff can read all articles" ON public.articles
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'editor') OR public.has_role(auth.uid(),'redactor') OR public.has_role(auth.uid(),'fotografo'));

CREATE POLICY "Redactors can insert articles" ON public.articles
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'editor') OR public.has_role(auth.uid(),'redactor'));

CREATE POLICY "Authors edit own, editors edit all" ON public.articles
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(),'admin')
    OR public.has_role(auth.uid(),'editor')
    OR (public.has_role(auth.uid(),'redactor') AND author_id = auth.uid())
  )
  WITH CHECK (
    public.has_role(auth.uid(),'admin')
    OR public.has_role(auth.uid(),'editor')
    OR (public.has_role(auth.uid(),'redactor') AND author_id = auth.uid())
  );

CREATE POLICY "Admins and editors delete articles" ON public.articles
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'editor'));

GRANT INSERT, UPDATE, DELETE ON public.articles TO authenticated;

CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE OR REPLACE FUNCTION public.publish_scheduled_articles()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.articles
  SET status = 'published', published_at = now()
  WHERE status = 'scheduled' AND scheduled_at <= now();
$$;

SELECT cron.schedule('publish-scheduled-articles', '* * * * *', $$SELECT public.publish_scheduled_articles();$$);

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.publish_scheduled_articles() FROM PUBLIC, anon, authenticated;

CREATE POLICY "Public read article images" ON storage.objects FOR SELECT USING (bucket_id = 'article-images');
CREATE POLICY "Editorial staff upload article images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'article-images' AND (
    public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'editor') OR public.has_role(auth.uid(),'redactor') OR public.has_role(auth.uid(),'fotografo')
  )
);
CREATE POLICY "Editorial staff update article images" ON storage.objects FOR UPDATE TO authenticated USING (
  bucket_id = 'article-images' AND (
    public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'editor') OR public.has_role(auth.uid(),'redactor') OR public.has_role(auth.uid(),'fotografo')
  )
);
CREATE POLICY "Admins editors delete article images" ON storage.objects FOR DELETE TO authenticated USING (
  bucket_id = 'article-images' AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'editor'))
);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, email, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)),
    NEW.email,
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  IF NEW.email = 'contacto@deldeporte.com' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- If the admin user already exists, grant the role now.
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role FROM auth.users WHERE email = 'contacto@deldeporte.com'
ON CONFLICT (user_id, role) DO NOTHING;
