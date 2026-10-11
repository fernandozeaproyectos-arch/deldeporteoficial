CREATE TABLE public.football_standings (
  league_id integer PRIMARY KEY,
  league_name text NOT NULL,
  league_logo text,
  season integer NOT NULL,
  rows jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.football_standings TO anon, authenticated;
GRANT ALL ON public.football_standings TO service_role;
ALTER TABLE public.football_standings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Standings public read" ON public.football_standings FOR SELECT TO anon, authenticated USING (true);