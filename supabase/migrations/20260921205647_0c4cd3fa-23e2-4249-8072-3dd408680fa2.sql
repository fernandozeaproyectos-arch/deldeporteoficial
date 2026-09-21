CREATE TABLE IF NOT EXISTS public.news_run_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  candidates integer NOT NULL DEFAULT 0,
  rejected integer NOT NULL DEFAULT 0,
  sent_to_ai integer NOT NULL DEFAULT 0,
  published integer NOT NULL DEFAULT 0,
  pending integer NOT NULL DEFAULT 0,
  duplicates integer NOT NULL DEFAULT 0,
  error text,
  outcome text NOT NULL DEFAULT 'running',
  detail text
);

GRANT SELECT ON public.news_run_log TO authenticated;
GRANT ALL ON public.news_run_log TO service_role;

ALTER TABLE public.news_run_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff read news run log" ON public.news_run_log
  FOR SELECT TO authenticated
  USING (app_private.has_role(auth.uid(), 'admin'::app_role) OR app_private.has_role(auth.uid(), 'editor'::app_role));

CREATE INDEX IF NOT EXISTS news_run_log_started_idx ON public.news_run_log (started_at DESC);

SELECT cron.alter_job(10, schedule := '*/30 * * * *');