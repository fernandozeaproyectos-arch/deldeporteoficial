# API-Sports: autorización y condiciones de uso

Respuesta por correo de support@api-sports.io a la consulta enviada el 21 de diciembre de 2026. El correo original lo conserva el propietario; este documento resume sus condiciones.

| Se puede | No se puede |
|---|---|
| Guardar resultados históricos | Revender o sublicenciar los datos originales |
| Calcular agregados propios | Exponerlos por otra API o feed |
| Publicar resultados seleccionados y análisis editoriales en DelDeporte.com, también con publicidad o patrocinio | Ofrecer exportaciones masivas |
| Conservar sin límite los agregados no reconstruibles | Permitir que se reconstruya la base de datos |

- **Plan gratuito:** el propietario confirmó el 22 de diciembre de 2026 que la autorización también lo cubre.
- No exige licencia adicional, pago ni atribución, mientras la suscripción esté vigente.
- **Al terminar la suscripción:** borrar datos originales, extractos y respaldos en 30 días.
- **No cubre derechos de terceros:** ligas, clubes, nombres, marcas ni escudos.
- **Sin confirmar:** otros productos (NBA, NFL), aplicación móvil, funciones de pago, cuotas de apuestas y publicación fuera de DelDeporte.com. Hay que preguntar antes de usarlos.

## Reglas para el código
1. El repositorio es público: nunca guardar en él respuestas, muestras reales ni extractos de API-Sports. Las pruebas usan datos inventados o los archivos abiertos.
2. Sólo `sync-live-football` llama al proveedor. Ningún visitante genera una consulta.
3. Todo análisis calculado con datos del proveedor sale por `publicAnalysis(…, "provider", …)`: cinco resultados recientes por club como máximo.
4. Liga MX, MLS, Argentina y Colombia (`PROVIDER_LEAGUES`) leen la temporada actual de `football_fixtures`; si falla, muestran su archivo fechado.
5. Los archivos abiertos (CC0 y CC BY 4.0) siguen siendo una fuente aparte. No mezclar las dos fuentes en la misma liga y temporada.
6. ESPN es otra fuente. Esta autorización no la cubre : sus marcadores llevan «ESPN:» en `status_long` y Analytics los descarta.

## Dependencias de `football_fixtures`
- **Navegador (clave pública):** En Vivo, Resultados, Calendario, portada y barra de marcadores, todos con `loadFixtures`. Usan de 6 horas a 3 días, salvo Resultados, que pide los 40 últimos.
- **API pública:** `/api/public/football/fixtures`.
- **Servidor:** sincronización, generación de noticias, contexto temporal y chat ambiental.

## Fin de la suscripción
1. Detener el cron `sync-live-football` y retirar la clave del proveedor.
2. Anotar la fecha en `data_providers.ended_on`; `purge_due` calcula el límite de 30 días.
3. Contar: `select * from purge_provider_data('api-sports', true)`.
4. Comprobar que `analytics_aggregates` conserva lo propio.
5. Borrar: `select * from purge_provider_data('api-sports', false)`. Debe devolver `remaining = 0` y dejar constancia en `data_purges`.
6. Confirmar que los respaldos de la base anteriores al borrado caducan o se eliminan dentro del plazo. **Pendiente:** verificar la retención real de respaldos en Lovable Cloud.
7. Eliminar copias locales y cachés.

La migración está en `docs/pending-migrations/analytics-2-fase-1.sql` y **sólo se ha aplicado su punto 2**: el público lee 45 días atrás y 15 adelante. Lovable Cloud guarda respaldos diarios.
