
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
