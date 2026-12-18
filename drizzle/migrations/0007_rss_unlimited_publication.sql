-- Sin cupos de publicación. Conservar los datos históricos de turnos.
DROP TRIGGER IF EXISTS guard_rss_editorial_publication ON public.articles;
DROP FUNCTION IF EXISTS public.guard_rss_editorial_publication();

-- Compatibilidad durante el despliegue con versiones anteriores del hook.
CREATE OR REPLACE FUNCTION public.claim_rss_editorial_slot()
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$ SELECT true $$;
REVOKE ALL ON FUNCTION public.claim_rss_editorial_slot() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_rss_editorial_slot() TO service_role;

CREATE OR REPLACE FUNCTION public.acquire_owned_rss_cycle(p_owner text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE acquired boolean;
BEGIN
  IF p_owner IS NULL OR length(p_owner) < 1 OR length(p_owner) > 100 THEN RETURN false; END IF;
  INSERT INTO public.app_secrets(key,value,expires_at,updated_at)
    VALUES ('rss_cycle_lease',p_owner,now()+interval '10 minutes',now())
    ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value,expires_at=EXCLUDED.expires_at,updated_at=EXCLUDED.updated_at
    WHERE app_secrets.expires_at IS NULL OR app_secrets.expires_at <= now()
    RETURNING true INTO acquired;
  RETURN coalesce(acquired,false);
END;
$$;
CREATE OR REPLACE FUNCTION public.renew_owned_rss_cycle(p_owner text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE renewed boolean;
BEGIN
  UPDATE public.app_secrets SET expires_at=now()+interval '10 minutes',updated_at=now()
    WHERE key='rss_cycle_lease' AND value=p_owner AND expires_at>now()
    RETURNING true INTO renewed;
  RETURN coalesce(renewed,false);
END;
$$;
CREATE OR REPLACE FUNCTION public.release_owned_rss_cycle(p_owner text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE released boolean;
BEGIN
  UPDATE public.app_secrets SET expires_at=now(),updated_at=now()
    WHERE key='rss_cycle_lease' AND value=p_owner
    RETURNING true INTO released;
  RETURN coalesce(released,false);
END;
$$;
REVOKE ALL ON FUNCTION public.acquire_owned_rss_cycle(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.renew_owned_rss_cycle(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_owned_rss_cycle(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acquire_owned_rss_cycle(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.renew_owned_rss_cycle(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_owned_rss_cycle(text) TO service_role;
NOTIFY pgrst, 'reload schema';

-- Solicitar un ciclo con la petición privada existente. No crear ni revelar credenciales.
DO $$
DECLARE job record;
BEGIN
  IF to_regclass('cron.job') IS NULL THEN RETURN; END IF;
  FOR job IN SELECT command FROM cron.job
    WHERE active AND command LIKE '%/api/public/hooks/generate-news%' AND command NOT LIKE '%purge%'
    ORDER BY jobid DESC LIMIT 1 LOOP
    IF job.command ILIKE '%bearer%' THEN EXECUTE job.command; END IF;
  END LOOP;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'No se pudo encolar el ciclo inmediato; puede ejecutarse desde el panel editorial';
END;
$$;
