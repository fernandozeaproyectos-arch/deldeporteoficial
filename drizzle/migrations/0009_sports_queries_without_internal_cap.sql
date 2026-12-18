-- Keep atomic metering and the existing service-only API, without local quotas.
CREATE OR REPLACE FUNCTION public.sports_api_reserve(
  _kind text,
  _total_cap integer DEFAULT NULL,
  _update_cap integer DEFAULT NULL
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _day date := (now() AT TIME ZONE 'utc')::date;
BEGIN
  INSERT INTO public.api_football_usage(day) VALUES (_day)
  ON CONFLICT (day) DO NOTHING;
  UPDATE public.api_football_usage
  SET requests = requests + 1,
      update_requests = update_requests + CASE WHEN _kind = 'update' THEN 1 ELSE 0 END,
      updated_at = now()
  WHERE day = _day;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.sports_api_reserve(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sports_api_reserve(text, integer, integer) TO service_role;
NOTIFY pgrst, 'reload schema';
