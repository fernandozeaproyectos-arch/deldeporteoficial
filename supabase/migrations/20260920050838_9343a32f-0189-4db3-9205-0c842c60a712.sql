-- 1) Control de consumo diario de la API deportiva
ALTER TABLE public.api_football_usage
  ADD COLUMN IF NOT EXISTS update_requests integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_result text,
  ADD COLUMN IF NOT EXISTS next_allowed_at timestamptz;

CREATE OR REPLACE VIEW public.sports_api_usage_daily
WITH (security_invoker = true) AS
SELECT
  day                AS fecha_utc,
  requests           AS consultas_totales,
  update_requests    AS consultas_actualizacion,
  updated_at         AS ultima_consulta,
  last_result        AS resultado,
  next_allowed_at    AS proximo_ciclo,
  remaining          AS restantes_proveedor
FROM public.api_football_usage;

GRANT SELECT ON public.sports_api_usage_daily TO service_role;

-- Reserva atómica de una consulta antes de llamar al proveedor.
CREATE OR REPLACE FUNCTION public.sports_api_reserve(
  _kind text,
  _total_cap integer DEFAULT 100,
  _update_cap integer DEFAULT 90
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _day date := (now() AT TIME ZONE 'utc')::date;
  _ok boolean;
BEGIN
  INSERT INTO public.api_football_usage(day) VALUES (_day)
  ON CONFLICT (day) DO NOTHING;

  UPDATE public.api_football_usage
     SET requests = requests + 1,
         update_requests = update_requests + CASE WHEN _kind = 'update' THEN 1 ELSE 0 END,
         updated_at = now()
   WHERE day = _day
     AND requests < _total_cap
     AND (_kind <> 'update' OR update_requests < _update_cap)
  RETURNING true INTO _ok;

  RETURN COALESCE(_ok, false);
END;
$$;

REVOKE ALL ON FUNCTION public.sports_api_reserve(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sports_api_reserve(text, integer, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.sports_api_record(
  _result text,
  _next_allowed_at timestamptz DEFAULT NULL,
  _remaining integer DEFAULT NULL,
  _calendar boolean DEFAULT false,
  _live boolean DEFAULT false
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _day date := (now() AT TIME ZONE 'utc')::date;
BEGIN
  INSERT INTO public.api_football_usage(day) VALUES (_day)
  ON CONFLICT (day) DO NOTHING;

  UPDATE public.api_football_usage
     SET last_result = _result,
         next_allowed_at = COALESCE(_next_allowed_at, next_allowed_at),
         remaining = COALESCE(_remaining, remaining),
         last_calendar_sync = CASE WHEN _calendar THEN now() ELSE last_calendar_sync END,
         last_live_sync = CASE WHEN _live THEN now() ELSE last_live_sync END,
         updated_at = now()
   WHERE day = _day;
END;
$$;

REVOKE ALL ON FUNCTION public.sports_api_record(text, timestamptz, integer, boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sports_api_record(text, timestamptz, integer, boolean, boolean) TO service_role;