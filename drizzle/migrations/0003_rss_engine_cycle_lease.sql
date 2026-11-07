CREATE OR REPLACE FUNCTION public.acquire_rss_cycle()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE acquired boolean;
BEGIN
  INSERT INTO public.app_secrets (key, value, expires_at, updated_at)
  VALUES ('rss_cycle_lease', 'locked', now() + interval '10 minutes', now())
  ON CONFLICT (key) DO UPDATE
  SET expires_at = EXCLUDED.expires_at, updated_at = EXCLUDED.updated_at
  WHERE app_secrets.expires_at IS NULL OR app_secrets.expires_at <= now()
  RETURNING true INTO acquired;
  RETURN COALESCE(acquired, false);
END;
$$;
REVOKE ALL ON FUNCTION public.acquire_rss_cycle() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acquire_rss_cycle() TO service_role;
COMMENT ON FUNCTION public.acquire_rss_cycle() IS 'Serializes RSS publication cycles without altering existing articles; stale leases expire after ten minutes.';