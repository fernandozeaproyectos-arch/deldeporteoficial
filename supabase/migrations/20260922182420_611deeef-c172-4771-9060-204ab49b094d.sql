CREATE OR REPLACE FUNCTION public.reserve_news_ai_call(p_log_id uuid, p_limit integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_used integer;
  v_day_start timestamptz;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('news_ai_call_budget'));
  v_day_start := date_trunc('day', (now() AT TIME ZONE 'America/Mexico_City')) AT TIME ZONE 'America/Mexico_City';
  SELECT COALESCE(SUM(ai_calls), 0) INTO v_used
  FROM public.news_run_log
  WHERE started_at >= v_day_start;
  IF v_used >= p_limit THEN
    RETURN false;
  END IF;
  UPDATE public.news_run_log
  SET ai_calls = COALESCE(ai_calls, 0) + 1
  WHERE id = p_log_id;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.news_ai_calls_today()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(ai_calls), 0)::int
  FROM public.news_run_log
  WHERE started_at >= (date_trunc('day', (now() AT TIME ZONE 'America/Mexico_City')) AT TIME ZONE 'America/Mexico_City');
$$;

REVOKE ALL ON FUNCTION public.reserve_news_ai_call(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_news_ai_call(uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.news_ai_calls_today() TO service_role, authenticated;