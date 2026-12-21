# DelDeporte Analytics: MVP de fútbol
Inteligencia avanzada detrás de cada jugada.

## Alcance
La primera versión, gratuita y sin registro, consulta exclusivamente football_fixtures con el cliente de lectura público. No se alteran los jobs, los resultados en vivo, las credenciales, las migraciones ni se hacen llamadas adicionales a proveedores.

Las diez competiciones prioritarias son Champions League (2), Liga MX (262), LaLiga (140), Premier League (39), Serie A (135), Bundesliga (78), Ligue 1 (61), MLS (253), Liga Argentina (128) y Liga Colombia (239). El identificador Colombia se corresponde con football_fixtures, no con el 242 utilizado para posiciones del proveedor de respaldo. Se conserva el sistema existente sin modificarlo.

## Contrato
GET /api/public/analytics/football?league=262&window=5&venue=all
Parámetros opcionales: season, teamA, teamB, fixture. Las ventanas válidas son 5, 10 y 20; venue all/home/away. Se acotan el rango temporal y los resultados, se comparten consultas concurrentes por liga y se conserva el snapshot en memoria por cinco minutos. La caché HTTP pública es de dos minutos; la caché por instancia no es una garantía de caché distribuida. No se emplea service_role.

Solo se incluyen partidos FT con marcador válido e IDs distintos. Si hay menos encuentros que los solicitados se identifica la muestra parcial; si no hay datos los promedios son null. El ranking exige muestras completas comparables. Las comparaciones por periodo anterior necesitan dos muestras completas. Los enfrentamientos directos se limitan a la competición y temporada. Los resultados de prórroga, penales o encuentros pendientes no se infieren. Los valores son descriptivos, sin probabilidades de victoria futura.

La interfaz está disponible en /analytics, prioriza el diseño adaptable a móviles y coloca Analytics antes de Más deportes en el menú. Los filtros se guardan en la URL para compartirlos. Se mantienen los componentes existentes de cabecera y pie.

## Evolución
- Preservar en el mismo flujo de ingestión los marcadores por mitades que ya devuelve /fixtures, en un cambio separado y aprobado que incluya pruebas y migración.
- Modelar metadatos por deporte, fuente, IDs, periodos y cobertura; no reutilizar supuestos de fútbol para NBA/NFL. Desarrollar adaptadores separados, consultas agrupadas, caché, licencias y presupuesto de API antes de habilitar cualquier nuevo proveedor.
- NBA: prioridad estadística por frecuencia de partidos, parciales por cuarto y comparaciones de últimas 5/10/20; validar acceso, licencias y cobertura de juegos antes de publicar.
- NFL: prioridad editorial estacional durante el final de la temporada regular y playoffs. Incorporar comparaciones deportivas solo cuando se apruebe y valide una fuente; no mostrar cifras simuladas.
- La selección editorial futura se basará en el calendario almacenado (partidos próximos, fase, cobertura y frescura) y configuración manual. No afirmar que un deporte tiene datos en vivo sin una fuente comprobada.
- SEO ampliado: SSR de datos, sitemaps y páginas canónicas útiles con fuente y fecha; proteger contra combinaciones de bajo valor.
- Revisar derechos de uso de datos y escudos antes de publicar/comercializar, así como el plan de API y caché distribuida si la carga real lo justifica.
- No activar nuevos cron, ninguna nueva API ni publicación a producción en esta rama.

## Pruebas
`node --import tsx --test tests/analytics-football.test.mjs` y `npm run build`.
