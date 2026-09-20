-- lovable-cron-fallback-reviewed: los marcadores en vivo requieren refresco cada 5 minutos durante los partidos; la función sale sin llamar a la API si no hay ventana activa.
select cron.unschedule('sync-live-football') where exists (select 1 from cron.job where jobname = 'sync-live-football');

select cron.schedule(
  'sync-live-football',
  '*/5 * * * *',
  $$ select net.http_get(
       url := 'https://project--846ae50b-798c-4b04-8246-0c61e748f57d.lovable.app/api/public/hooks/sync-live-football',
       timeout_milliseconds := 30000
     ); $$
);