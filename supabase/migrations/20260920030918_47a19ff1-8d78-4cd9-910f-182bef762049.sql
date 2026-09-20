CREATE TABLE IF NOT EXISTS public.football_fixtures (
  fixture_id bigint PRIMARY KEY,
  league_id integer NOT NULL,
  league_name text NOT NULL DEFAULT '',
  league_logo text,
  country text,
  season integer,
  round text,
  kickoff_at timestamptz NOT NULL,
  status_short text NOT NULL DEFAULT 'NS',
  status_long text,
  elapsed integer,
  home_team_id integer,
  home_team_name text NOT NULL DEFAULT '',
  home_team_logo text,
  away_team_id integer,
  away_team_name text NOT NULL DEFAULT '',
  away_team_logo text,
  home_score integer,
  away_score integer,
  venue text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS football_fixtures_kickoff_idx ON public.football_fixtures (kickoff_at);
CREATE INDEX IF NOT EXISTS football_fixtures_status_idx ON public.football_fixtures (status_short);

GRANT SELECT ON public.football_fixtures TO anon;
GRANT SELECT ON public.football_fixtures TO authenticated;
GRANT ALL ON public.football_fixtures TO service_role;

ALTER TABLE public.football_fixtures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "football_fixtures public read" ON public.football_fixtures
  FOR SELECT USING (true);

CREATE POLICY "football_fixtures server-only writes" ON public.football_fixtures
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (true) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.api_football_usage (
  day date PRIMARY KEY,
  requests integer NOT NULL DEFAULT 0,
  remaining integer,
  last_live_sync timestamptz,
  last_calendar_sync timestamptz,
  last_error text,
  last_error_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.api_football_usage TO service_role;

ALTER TABLE public.api_football_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "api_football_usage no public access" ON public.api_football_usage
  FOR SELECT TO anon, authenticated USING (false);