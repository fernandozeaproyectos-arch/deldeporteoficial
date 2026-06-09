
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Drop existing if any
DO $$ BEGIN
  PERFORM cron.unschedule('deldeporte-generate-chat');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

SELECT cron.schedule(
  'deldeporte-generate-chat',
  '* * * * *',
  $$
  SELECT net.http_post(
    url := 'https://deldeporte.lovable.app/api/public/hooks/generate-chat',
    headers := '{"Content-Type":"application/json","apikey":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpsZXlucnR4cXp4eWp2b3B5dGxqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAxODk3MjQsImV4cCI6MjA5NTc2NTcyNH0.hYjliy1yJ4GgOzG7btA_zGnqgWVKGEWaZ2TlTKbPCmU"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);
