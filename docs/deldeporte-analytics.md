# DelDeporte Analytics Beta histórica
Inteligencia avanzada detrás de cada jugada.

## Fuente y restricciones de publicación
El lanzamiento beta **no usa API-Football, ESPN, tablas de resultados de producción, sus credenciales ni llamadas a un proveedor**. El usuario autorizó avanzar con archivos abiertos mientras se solicita por separado permiso para publicar datos del proveedor. No se modifican resultados en vivo, cron, RSS, migraciones ni panel administrativo.

Los diez archivos de `src/lib/analytics/archives/` se normalizaron de OpenFootball (football.json, champions-league y world), cuyas licencias CC0 1.0 se verificaron. Se conservan el repositorio, ruta, hash Git del blob, temporada, conteo importado y registros excluidos por fuente. Se incluyen solo marcadores de fin del tiempo reglamentario y parciales coherentes cuando existen. En formatos de texto se excluyen marcadores explícitos de prórroga o penales. No se guardan calendarios futuros, escudos, gráficos, cuotas ni datos personales. Los datos factuales se atribuyen; CC0 no cubre marcas ni derechos de terceros.

Licencias originales:
- https://github.com/openfootball/football.json/blob/master/LICENSE.md
- https://github.com/openfootball/champions-league/blob/master/LICENSE.md
- https://github.com/openfootball/world/blob/master/LICENSE.md
- https://creativecommons.org/publicdomain/zero/1.0/

La fecha de consulta del archivo es 2026-12-21, no la fecha del último partido. Cada liga indica fecha del último marcador y el número de partidos disponibles. Las cinco ligas europeas incluyen archivos 2025/26 y parte de 2026/27 (hasta septiembre de 2026). Champions usa 2025/26; Liga MX, 2024/25; MLS, Argentina y Colombia, parte de 2025. **No son bases completas ni actuales.** No se inventan resultados ni se presentan calendarios o pronósticos sin validar. El archivo es estático hasta una siguiente actualización revisada y versionada. Fecha nominal del partido convertida a mediodía UTC únicamente para conservar el día, sin afirmar hora de inicio.

## API y análisis
GET /api/public/analytics/football?league=262&window=5&venue=all. Ventanas 5, 10 y 20; condición all/home/away; opcionales season, teamA, teamB, fixture (este último no activa próximos en archivo). El motor pure buildAnalysis usa IDs internos deterministas por nombre exacto y liga; variantes de nombre no se fusionan automáticamente. Los ranking muestran muestras completas comparables, no tablas oficiales. Los parciales usan solo encuentros con el dato disponible; en rankings de parciales se exige la muestra completa. Las frecuencias describen el pasado y no son pronósticos.

En /analytics la portada es Radar Analytics, con regularidad, goles, defensa, más de 2.5 goles, ambos anotan, empates, porterías a cero, partidos sin derrota y goles por mitad. Se puede pasar al comparador desde cada equipo. Enlaces a fuente y licencia, cobertura, filtros, fechas y explicación de muestras. El menú mantiene Más deportes al final.

## Verificación local
Instalar dependencias y ejecutar `npm run dev`, abrir /analytics. El entorno de desarrollo del portal conserva sus integraciones existentes; no realizar acciones de administración en él si usa BD de producción. Analytics no necesita credenciales.
`node --import tsx --test tests/analytics-football.test.mjs tests/football-espn-fallback.test.mjs tests/football-refresh-policy.test.mjs`
`npx tsc --noEmit`
`npm run build`

## Siguiente evolución
Verificar licencia actual antes de integrar datos del proveedor. Guardar fuente, licencia, periodo y fecha de vigencia por dataset. Si se actualizan los archivos abiertos, validar conteos y fechas de corte, preservar versiones, no combinar con datos de permiso pendiente. Integrar próximos partidos, lesiones, alineaciones, NFL y NBA solo con fuentes comprobadas; no hacer pasar datos históricos por actualidad.
