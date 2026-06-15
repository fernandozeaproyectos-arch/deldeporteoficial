CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

DO $$
DECLARE jid bigint;
BEGIN
  FOR jid IN SELECT jobid FROM cron.job WHERE jobname IN ('mundial-generate-news') LOOP
    PERFORM cron.unschedule(jid);
  END LOOP;
END $$;

SELECT cron.schedule('mundial-generate-news','*/15 * * * *', $cmd$
  SELECT net.http_post(
    url := 'https://project--846ae50b-798c-4b04-8246-0c61e748f57d.lovable.app/api/public/hooks/generate-news',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := '{"limit":2}'::jsonb);
$cmd$);