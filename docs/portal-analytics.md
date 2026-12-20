# DelDeporte — estadísticas del portal

Ruta: /admin?modulo=portal. Solo rol admin (permiso portalAnalytics) en la ruta y en cada llamada de servidor.

## Conexión de Google

1. Crear una cuenta de servicio dedicada en Google Cloud y habilitar Google Analytics Data API y Google Search Console API.
2. Dar a su correo el rol Lector (Viewer) de la propiedad GA4 y acceso de lectura a la propiedad de Search Console de DelDeporte.
3. Generar una clave JSON de cuenta de servicio. No enviarla por chat, correo, repositorio ni archivos públicos.
4. En el CMS, abrir Estadísticas del portal → Conexiones, indicar el ID numérico GA4 (no el ID de medición G-...), la propiedad Search Console exacta y adjuntar la clave. Es posible conectar una sola fuente.
5. Guardar y consultar el informe. Un permiso insuficiente o una API desactivada se muestra como error; no se interpreta como tráfico cero.
6. Para rotar la clave, subir otra clave y revocar la antigua en Google Cloud. Desconectar elimina la fila de configuración del CMS; no revoca la clave en Google ni borra informes.

No se requiere biblioteca adicional ni migración. La configuración se guarda en la tabla privada de servidor app_secrets, clave portal_google_reporting_v1; no se devuelve la clave al navegador. No se registra el cuerpo de Google, el token ni el archivo. La cuenta de servicio solo solicita los scopes analytics.readonly y webmasters.readonly. No se envían datos de audiencia del CMS a Google: solo consultas agregadas. La etiqueta y la recolección GA4 existente no se modifican.

## Informes

- GA4: últimos 7/30/90 días completos hasta ayer según calendario CDMX; intervalo precedente de igual duración. Se filtran los hosts del portal y se excluyen rutas privadas. Secciones son vistas de páginas de categoría, no suma de artículos por categoría. Sesiones nuevas/recurrentes se clasifican según newVsReturning. Los usuarios diarios no son aditivos.
- Search Console: búsqueda web, datos finales, hasta tres días atrás según calendario de Los Ángeles. Series y principales consultas y páginas; Google puede omitir filas. El CTR y posición se obtienen del agregado de Google.
- Los desgloses principales no son totales de todas las dimensiones. Los reportes incompletos se identifican y un dato ausente se presenta como guion.
- Caché de cinco minutos en el servidor por configuración y periodo, sin sondeo público ni llamada por visita. El PDF contiene únicamente métricas agregadas disponibles.

Referencias de implementación:
- https://developers.google.com/identity/protocols/oauth2/service-account
- https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/batchRunReports
- https://developers.google.com/analytics/devguides/reporting/data/v1/api-schema
- https://developers.google.com/webmaster-tools/v1/searchanalytics/query
