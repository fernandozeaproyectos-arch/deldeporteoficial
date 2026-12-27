# Radar Deportivo (fase 1)

Selección editorial de videos de YouTube en tarjetas que abren el original. No se descargan, reproducen ni copian videos ni miniaturas.

## Piezas
- `docs/pending-migrations/radar-deportivo.sql`: tablas `radar_*`, solo de servidor. aplicada en producción el 27 de diciembre de 2026.
- `src/lib/radar.ts`: reglas puras (clasificar, excluir, ordenar, detectar Shorts). `src/lib/radar-sources.ts`: canales sugeridos.
- `src/lib/radar.server.ts`: única puerta a la YouTube Data API y lectura pública. Ningún visitante genera una consulta.
- `src/lib/radar.functions.ts`: funciones públicas y del panel. Permisos `radar` (admin y editor: videos y estadísticas) y `radarSources` (solo admin: fuentes y ajustes).
- Página `/radar-deportivo`, bloque en `/videos` y panel `/admin/radar`.
- Pruebas: `tests/radar.test.ts` y `tests/radar-db.test.mjs`.

## Reglas de YouTube que condicionan el diseño
Developer Policies, consultadas el 27 de diciembre de 2026 (versión del 6 de noviembre):
- Los datos públicos se guardan 30 días como máximo sin actualizarlos (III.E.4). Aquí se actualizan cada 6 horas y se borran a los 29 días.
- No se crean métricas derivadas de datos de la API (III.E.4.h). No se piden ni guardan vistas, «me gusta» ni suscriptores; el orden usa fecha y prioridad editorial. El panel solo cuenta tarjetas vistas y pulsadas en DelDeporte.
- Lo que no es de YouTube se identifica como propio: la leyenda aclara que selección, orden y etiquetas son de DelDeporte.
- Cada tarjeta lleva el icono de YouTube y enlaza al video (III.F.2). Las miniaturas se muestran completas y sin nada encima.
- No se puede vender publicidad en una página con estos datos si el resto no tiene valor suficiente por sí mismo (III.G.1.d). La página empieza por la producción propia y, sin ella, no se indexa.
- Un solo proyecto y una sola clave; nada de scraping ni de varias claves para ampliar cuota.
- Los videos para niños quedan fuera. También los privados, con restricción de edad o no disponibles en ninguno de nuestros países principales.

## Activación
1. En Google Cloud: crear un proyecto, activar «YouTube Data API v3» y crear una clave limitada a esa API. Guardarla como secreto `YOUTUBE_API_KEY`.
2. Aplicar `docs/pending-migrations/radar-deportivo.sql`.
3. En `/admin/radar`: añadir canales, abrir cada uno, confirmar su identidad y aprobar los primeros videos con «Revisar ahora».
4. Programar el proceso (cuando se quiera automatizar) y activar la automatización en Ajustes:

```sql
insert into public.app_secrets(key,value)
values('radar_cron_token', encode(extensions.gen_random_bytes(32),'hex')) on conflict (key) do nothing;
select cron.schedule('sync-radar','*/30 * * * *',$$ select net.http_post(
  url := 'https://deldeporte.com/api/public/hooks/sync-radar',
  headers := jsonb_build_object('Authorization','Bearer ' || (select value from public.app_secrets where key='radar_cron_token')),
  timeout_milliseconds := 55000); $$);
-- La limpieza de 29 días no depende de que la automatización esté encendida.
select cron.schedule('radar-purge','17 9 * * *','select public.radar_purge()');
```

Para detenerlo todo: Ajustes → Desactivar. Para quitarlo: `cron.unschedule` de ambas tareas y borrar las tablas `radar_*`.

## Consumo
Cada llamada cuesta 1 unidad; la cuota estándar es de 10,000 al día. Un canal se consulta cada 30 minutos si publicó en las últimas 12 horas, cada hora hasta 48 horas, cada 3 horas hasta una semana y cada 12 horas después. Con 24 canales, el peor caso ronda 1,300 unidades al día. El tope propio inicial es 2,000. No se usa `search.list` ni inteligencia artificial.

## Límites conocidos
- YouTube no indica en su API qué es un Short: se deduce por formato vertical y hasta 3 minutos.
- Las etiquetas salen del título. Sin pista clara, los clubes y ligas usan su deporte y país; los medios y creadores van a Más deportes. Un editor puede corregirlas.
- Un video eliminado puede seguir visible hasta 6 horas. «Retirar ahora» actúa como máximo en un minuto.

## Validación jurídica pendiente
1. Uso de miniaturas, nombres y marcas de clubes, ligas y medios en un portal con ingresos.
2. Alcance de «no agregar datos de canales de distintos propietarios» (III.E.2): se refiere a métricas, que aquí no se usan, pero conviene confirmarlo.
3. Publicidad o patrocinio en `/radar-deportivo` y `/videos` antes de venderlos.
4. Procedimiento de retirada para México, España y Estados Unidos. En este último, si se quiere la protección de la DMCA, hay que designar un agente ante la Copyright Office.
5. Nuevos textos de la política de privacidad y de los términos.
