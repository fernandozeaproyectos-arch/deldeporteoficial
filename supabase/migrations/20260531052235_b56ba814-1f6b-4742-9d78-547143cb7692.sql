
UPDATE public.articles
SET image_url = 'https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=1280&q=80'
WHERE slug = 'psg-campeon-champions-league-2025-2026-final-historica';

UPDATE public.articles
SET image_url = 'https://images.unsplash.com/photo-1551958219-acbc608c6377?w=1280&q=80'
WHERE slug = 'mundial-2026-todo-lo-que-debes-saber-formato-48-selecciones';

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.schedule(
  'auto-generate-news-every-2h',
  '0 */2 * * *',
  $$
  SELECT net.http_post(
    url := 'https://project--ca2152af-d3fc-43e9-9ba3-e4ecd6c7eecb.lovable.app/api/public/hooks/generate-news',
    headers := '{"Content-Type":"application/json","apikey":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpsZXlucnR4cXp4eWp2b3B5dGxqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAxODk3MjQsImV4cCI6MjA5NTc2NTcyNH0.hYjliy1yJ4GgOzG7btA_zGnqgWVKGEWaZ2TlTKbPCmU"}'::jsonb,
    body := '{"limit":6}'::jsonb
  ) AS request_id;
  $$
);
