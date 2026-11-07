-- RSS local: nuevos géneros y una sección para las disciplinas de la agenda.
ALTER TYPE public.article_type ADD VALUE IF NOT EXISTS 'analisis';
ALTER TYPE public.article_category ADD VALUE IF NOT EXISTS 'otros-deportes';

-- Reserva persistente: múltiples llamadas o instancias no duplican un turno.
CREATE TABLE IF NOT EXISTS public.rss_editorial_slots (
  slot_at timestamptz PRIMARY KEY,
  claimed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.rss_editorial_slots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.rss_editorial_slots FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_rss_editorial_slot()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  slot timestamptz := to_timestamp(floor(extract(epoch FROM now()) / 1800) * 1800);
  day_start timestamptz := date_trunc('day', now() AT TIME ZONE 'America/Mexico_City') AT TIME ZONE 'America/Mexico_City';
  inserted integer;
BEGIN
  PERFORM pg_advisory_xact_lock(807030);
  IF (SELECT count(*) FROM public.articles WHERE status::text = 'published' AND source_url IS NOT NULL AND published_at >= day_start) >= 80 THEN
    RETURN false;
  END IF;
  INSERT INTO public.rss_editorial_slots(slot_at) VALUES (slot) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS inserted = ROW_COUNT;
  RETURN inserted = 1;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_rss_editorial_slot() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_rss_editorial_slot() TO service_role;

-- Límite atómico incluso si dos procesos se solapan o hay un reintento tardío.
CREATE OR REPLACE FUNCTION public.guard_rss_editorial_publication()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  day_start timestamptz := date_trunc('day', now() AT TIME ZONE 'America/Mexico_City') AT TIME ZONE 'America/Mexico_City';
  slot timestamptz := to_timestamp(floor(extract(epoch FROM now()) / 1800) * 1800);
BEGIN
  IF NEW.status::text <> 'published' OR NEW.author <> 'Redacción DelDeporte' OR NEW.source_url IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status::text = 'published' THEN RETURN NEW; END IF;
  END IF;
  PERFORM pg_advisory_xact_lock(807030);
  IF (SELECT count(*) FROM public.articles WHERE status::text = 'published' AND source_url IS NOT NULL AND published_at >= day_start AND id <> NEW.id) >= 80 THEN
    RAISE EXCEPTION 'Límite editorial diario de 80 noticias alcanzado';
  END IF;
  IF (SELECT count(*) FROM public.articles WHERE status::text = 'published' AND author = 'Redacción DelDeporte' AND source_url IS NOT NULL AND published_at >= slot AND id <> NEW.id) >= 2 THEN
    RAISE EXCEPTION 'Límite de dos noticias por turno de media hora alcanzado';
  END IF;
  NEW.published_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_rss_editorial_publication ON public.articles;
CREATE TRIGGER guard_rss_editorial_publication BEFORE INSERT OR UPDATE ON public.articles
  FOR EACH ROW EXECUTE FUNCTION public.guard_rss_editorial_publication();

-- Exponer las funciones nuevas a PostgREST tras confirmar la migración.
NOTIFY pgrst, 'reload schema';

-- Conservar URL, cabeceras y credenciales del cron existente. No inventar destinos.
-- Si no hay cron, fallar explícitamente: un administrador debe configurar el destino.
DO $$
DECLARE job record; retained boolean := false; kickoff text;
BEGIN
  FOR job IN SELECT jobid, command FROM cron.job WHERE command LIKE '%/api/public/hooks/generate-news%' AND command NOT LIKE '%purge%' ORDER BY active DESC, jobid DESC LOOP
    IF NOT retained THEN
      PERFORM cron.alter_job(job.jobid, schedule := '*/30 * * * *', command := regexp_replace(job.command, '"limit"[[:space:]]*:[[:space:]]*[0-9]+', '"limit":2', 'g'), active := true);
      kickoff := regexp_replace(job.command, '"limit"[[:space:]]*:[[:space:]]*[0-9]+', '"limit":2', 'g');
      retained := true;
    ELSE
      PERFORM cron.alter_job(job.jobid, active := false);
    END IF;
  END LOOP;
  IF NOT retained THEN RAISE EXCEPTION 'Configurar primero el cron generate-news con el destino de esta instalación'; END IF;
  -- Queue one immediate cycle using the already configured private request.
  -- pg_net performs the HTTP request after this migration commits.
  IF kickoff ILIKE '%bearer%' THEN
    EXECUTE kickoff;
  ELSE
    RAISE WARNING 'Cron RSS sin Authorization Bearer; no se ejecutó el arranque inmediato';
  END IF;
END;
$$;
