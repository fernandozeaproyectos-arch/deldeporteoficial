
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
