CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Remove any prior schedules with the same name to avoid duplicates
DO $$
BEGIN
  PERFORM cron.unschedule('deldeporte-generate-news');
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

DO $$
BEGIN
  PERFORM cron.unschedule('deldeporte-refresh-images');
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- Auto-generate fresh news every 3 hours
SELECT cron.schedule(
  'deldeporte-generate-news',
  '0 */3 * * *',
  $cron$
  SELECT net.http_post(
    url := 'https://project--ca2152af-d3fc-43e9-9ba3-e4ecd6c7eecb.lovable.app/api/public/hooks/generate-news',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := '{"limit":8}'::jsonb,
    timeout_milliseconds := 60000
  );
  $cron$
);

-- Refresh missing/bad images every hour
SELECT cron.schedule(
  'deldeporte-refresh-images',
  '15 * * * *',
  $cron$
  SELECT net.http_get(
    url := 'https://project--ca2152af-d3fc-43e9-9ba3-e4ecd6c7eecb.lovable.app/api/public/hooks/refresh-images?missing=1',
    timeout_milliseconds := 60000
  );
  $cron$
);