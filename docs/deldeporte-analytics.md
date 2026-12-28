# DelDeporte Analytics Beta histórica
Inteligencia avanzada detrás de cada jugada.

## Fuentes desde Analytics 2.0
Liga MX, MLS, Argentina y Colombia muestran la temporada actual con los partidos que el portal ya guarda (API-Sports, ver `api-sports-autorizacion.md`), sin consultas adicionales. Solo cuentan los terminados en 90 minutos. Las demás ligas y las temporadas anteriores siguen con los archivos abiertos descritos abajo; las dos fuentes nunca se mezclan en una temporada.

## Archivos abiertos: fuente y restricciones
Los archivos **no usan API-Football, ESPN, tablas de resultados de producción, sus credenciales ni llamadas a un proveedor**. El usuario autorizó avanzar con archivos abiertos mientras se solicita por separado permiso para publicar datos del proveedor. No se modifican resultados en vivo, cron, RSS, migraciones ni panel administrativo.

Los diez archivos de `src/lib/analytics/archives/` se iniciaron con OpenFootball (football.json, champions-league y world), cuyas licencias CC0 1.0 se verificaron. Una actualización revisada incorpora resultados de **Jingbifen (jingbifen.net), CC BY 4.0**, únicamente para las cinco primeras divisiones europeas y la fase de liga de Champions 2026/27. Se conserva la atribución a ambas fuentes y se identifican las licencias de cada archivo. Se conservan el repositorio, ruta, hash Git del blob, temporada, conteo importado y registros excluidos por fuente. Se incluyen solo marcadores de fin del tiempo reglamentario y parciales coherentes cuando existen. En formatos de texto se excluyen marcadores explícitos de prórroga o penales. No se guardan calendarios futuros, escudos, gráficos, cuotas ni datos personales. Los datos factuales se atribuyen; CC0 no cubre marcas ni derechos de terceros.

Licencias originales:
- https://github.com/openfootball/football.json/blob/master/LICENSE.md
- https://github.com/openfootball/champions-league/blob/master/LICENSE.md
- https://github.com/openfootball/world/blob/master/LICENSE.md
- https://creativecommons.org/publicdomain/zero/1.0/

La fecha de consulta del archivo es 2026-12-21, no la fecha del último partido. El archivo combinado contiene 3,503 marcadores; la actualización incorpora 617 nuevos tras validar 233 coincidencias de marcador entre las fuentes. Cada liga indica fecha del último marcador y el número de partidos disponibles. Las cinco ligas europeas incluyen archivos 2025/26 y parte de 2026/27: fechas de corte 20 de diciembre de 2026 salvo Ligue 1 (13 de diciembre). Champions incluye 2025/26 y 2026/27 hasta 9 de diciembre. Liga MX, 2024/25; MLS, Argentina y Colombia, parte de 2025. No se añadieron muestras recientes de playoffs americanos porque no especifican fin reglamentario ni prórroga. **No son bases completas ni actuales.** No se inventan resultados ni se presentan calendarios o pronósticos sin validar. El archivo es estático hasta una siguiente actualización revisada y versionada. Las fechas de Jingbifen se convierten desde Asia/Shanghai al día local de la competición europea; no se conservan horas de saque. Fecha nominal del partido convertida a mediodía UTC únicamente para conservar el día, sin afirmar hora de inicio.

## API y análisis
GET /api/public/analytics/football?league=262&window=5&venue=all. Ventanas 5, 10 y 20; condición all/home/away; opcionales season, teamA, teamB, fixture (este último no activa próximos en archivo). El motor pure buildAnalysis usa IDs internos deterministas por nombre exacto y liga; variantes de nombre no se fusionan automáticamente. Los ranking muestran muestras completas comparables, no tablas oficiales. Los parciales usan solo encuentros con el dato disponible; en rankings de parciales se exige la muestra completa. Las frecuencias describen el pasado y no son pronósticos.

En /analytics la portada es Radar Analytics, con regularidad, goles, defensa, más de 2.5 goles, ambos anotan, empates, porterías a cero, partidos sin derrota y goles por mitad. Se puede pasar al comparador desde cada equipo. Enlaces a fuente y licencia, cobertura, filtros, fechas y explicación de muestras. El menú mantiene Más deportes al final.

## Verificación local
Instalar dependencias y ejecutar `npm run dev`, abrir /analytics. El entorno de desarrollo del portal conserva sus integraciones existentes; no realizar acciones de administración en él si usa BD de producción. Analytics no necesita credenciales.
`node --import tsx --test tests/analytics-football.test.mjs tests/football-espn-fallback.test.mjs tests/football-refresh-policy.test.mjs`
`npx tsc --noEmit`
`npm run build`

## Actualización controlada de archivos abiertos
Fuente verificada: https://github.com/marksixdata/football-basketball-results (README y LICENSE). El autor declara compilación de resultados públicos, CC BY 4.0, incluida reutilización comercial con atribución. Etiqueta de crédito visible: Data: Jingbifen (jingbifen.net) — https://jingbifen.net. Se han normalizado nombres, convertido días y excluido duplicados; no se importa la información en chino ni se usan cuotas. La licencia no concede derechos de terceros ni de marcas.
- CSV revisado: blob `e18824a0b32d894699c000b361884a079abdbfb7`; LICENSE revisada: blob `d54e82be7f6a85007566a1a00c6b1a3f6cd64256`.
- Descargar ambos archivos del repositorio de la fuente. Confirmar que la licencia y los términos vigentes no cambian; usar el SHA Git del CSV revisado. Ejecutar desde la raíz del repo:
  `python scripts/update-analytics-archive.py /ruta/football-results.csv /ruta/LICENSE --blob SHA_REVISADO --as-of AAAA-MM-DD`
- Si la simulación es correcta, repetir con `--apply`. El importador comprueba la huella de los archivos, licencia, esquema, temporada, equipos, fechas, duplicados, límites de parciales y los marcadores ya conocidos. Detiene la actualización ante discrepancias o ausencia de resultados previamente incorporados; no borra datos y no ejecuta cambios en producción.
- Ejecutar las pruebas unitarias, TypeScript, `npm run build` y `node scripts/check-analytics-build.mjs` antes de sincronizar/publicar.
- No se activa cron ni GitHub Actions en esta versión. La actualización de las fuentes no implica disponibilidad garantizada de resultados nuevos; el proceso se mantiene bajo revisión hasta confirmar estabilidad y licencia de los demás deportes.

## Siguiente evolución
Verificar licencia actual antes de integrar datos del proveedor. Guardar fuente, licencia, periodo y fecha de vigencia por dataset. Si se actualizan los archivos abiertos, validar conteos y fechas de corte, preservar versiones, no combinar con datos de permiso pendiente. Integrar próximos partidos, lesiones, alineaciones, NFL y NBA solo con fuentes comprobadas; no hacer pasar datos históricos por actualidad.

## Contexto estadístico (fase 1 visual)
La respuesta de la API añade `baseline`: tasas observadas de la competición en la misma selección (resultado, promedio de goles, líneas 0.5 a 4.5, ambos anotan, porterías a cero y matriz de marcadores). Sirve para contextualizar la muestra de cada equipo; no es una probabilidad futura ni incorpora cuotas. Cada ranking informa `leaders` (equipos empatados en el primer lugar) y `lowerIsBetter`. Solo compiten equipos con partidos en la temporada más reciente de la selección, para no mezclar equipos descendidos con muestras antiguas. Un archivo con más de cuatro meses de retraso frente al más reciente se marca como «Archivo antiguo».

Cada bloque muestra la competición activa y permite cambiarla sin perder la posición de lectura. Los logotipos de liga son los que ya usa el portal en Posiciones y Calendario (`football-leagues.ts`), solo para identificar la competición; las marcas pertenecen a sus titulares y no están cubiertas por las licencias de datos. Las animaciones se desactivan con «reducir movimiento».

## Herramientas de comparación
- `markets` (API): 17 mercados liquidados solo con marcadores del archivo, con conteo por equipo y promedio de la competición. Los de descanso excluyen partidos sin parcial.
- Condición `split`: equipo A como local y equipo B como visitante; los rankings siguen usando todos los partidos.
- Calculadora de cuotas: convierte la cuota que escribe el visitante (decimal o americana con signo) en probabilidad implícita. No se guarda ni se envía, no usa cuotas de terceros y no recomienda apostar.
- `table` (API): todos los equipos con ventana completa. La muestra por defecto es de 10 partidos.
- Los nombres se muestran con un estilo único (`displayName`); los identificadores conservan el nombre de la fuente. La imagen para compartir incluye la atribución CC BY 4.0 cuando corresponde.

## Título y descenso (estimación)
- Es la única sección con probabilidades futuras y se presenta como estimación de un modelo, separada de las frecuencias observadas.
- `outlook-model.ts`: modelo de goles Poisson (ataque, defensa y localía, con más peso a lo reciente y corrección por muestra corta) y 20.000 simulaciones de los partidos pendientes. Semilla fija.
- Tras actualizar los archivos hay que ejecutar `npx tsx scripts/build-analytics-outlook.ts`; una prueba falla si `outlook.json` quedó desfasado.
- Validación: 1.789 partidos predichos solo con datos anteriores, pérdida logarítmica 0,990 frente a 1,059 de las frecuencias base. Corte del 21-dic-2025 en cinco ligas: Brier de título 0,012 (azar 0,049) y de descenso 0,060 (azar 0,117). Es una sola temporada.
- Límites: ignora lesiones, fichajes, sanciones y calendario; desempata por diferencia de goles; los marcadores ausentes del archivo se simulan. En Champions los rivales pendientes se sortean porque la fuente no incluye el calendario.
- Liga MX, MLS, Argentina y Colombia no tienen estimación: su archivo no cubre la temporada actual.

## Escudos
`crests.ts` relaciona cada club con el mismo CDN que usa el portal. Son marcas de cada club y no están cubiertas por las licencias de datos. Sin escudo verificado: La Equidad y Envigado FC (se muestran iniciales).

## Indexación

- Cada competición tiene su página: `/analytics/<liga>` (`src/lib/analytics/leagues.ts`). Son direcciones publicadas: no renombrarlas. `/analytics?league=` sigue funcionando y apunta a la página de la liga como canónica.
- El servidor incluye el análisis en el primer HTML; los cambios posteriores usan la API pública.
- `sitemap-pages.xml` lista Analytics, sus ligas y las etiquetas de Fútbol con cinco notas o más entre las 1.000 más recientes.
- El ciclo de noticias avisa a IndexNow de las notas publicadas en las últimas 48 horas (`src/lib/indexnow.server.ts`). La clave de `public/` es pública por diseño; el registro de lo avisado está en `app_secrets` (`indexnow:announced-v1`).

## Power Ranking e índices propios

`src/lib/analytics/power.ts` deriva Power, Ataque, Defensa y Momento del mismo modelo de goles de la temporada
(`outlook-model.ts`). Usa todos los partidos confirmados de la competición, no los filtros de muestra ni condición, y no se
publica hasta que el 75 % de los equipos tenga 5 partidos (50 % en Libertadores y Sudamericana, donde muchos clubes caen en las fases previas). `scripts/backtest-analytics-power.ts` lo valida sin datos futuros:
3,749 partidos, Brier 0.587 frente a 0.634 de las frecuencias de la liga. El Momento no anticipa resultados (r = 0.036) y se
presenta como descripción. Se descartó un índice de consistencia: no se mantiene entre partidos pares e impares (r = 0.06).
Si cambian los archivos, repite el script y actualiza las cifras de `PowerRanking.tsx`.

## Páginas de partido (Match Center básico)
- Dirección: `/analytics/partido/<local>-vs-<visitante>-<id>`. Solo cuenta el número final; la canónica la calcula el servidor. Se enlazan desde Calendario (partidos por jugar de las competiciones con calendario) y desde Radar.
- `src/lib/analytics/match.server.ts` lee **un** partido de `football_fixtures` (nunca llama a API-Sports) y solo dentro de la ventana pública de 45 días atrás y 15 adelante, para que nadie recorra el historial partido a partido.
- Todo se calcula con partidos anteriores, también cuando el partido ya terminó. Los archivos abiertos no guardan la hora, así que se excluye el día completo del partido.
- Con datos de API-Sports se mantiene el límite de cinco resultados visibles por club.
- Las ligas europeas toman el calendario de API-Sports y el historial de los archivos abiertos. `clubIdentity` empareja los nombres; un club desconocido no se adivina: la página sale sin análisis y con `noindex`. **Al empezar cada temporada hay que revisar los ascensos** (`tests/analytics-match.test.ts`).
- Se publica la estimación de local, empate y visitante (Brier 0.5874 frente a 0.6337 de la base, 3,749 partidos). **No** se publican probabilidades del modelo para goles ni marcador exacto: en la misma prueba no mejoraron de forma significativa a la frecuencia de la liga (más de 2.5: −0.0019 ± 0.0032; ambos anotan: −0.0012 ± 0.0027).
- No hay marcador en vivo en esta página; remite a En Vivo.

## Enlaces desde el resto del portal
- **Resultados:** los partidos finalizados de las competiciones con calendario enlazan a su página de análisis. Los marcadores de respaldo de ESPN no.
- **Posiciones:** cada tabla con estadísticas enlaza a su Power Ranking.
- **Noticias de fútbol:** `src/lib/analytics/news-link.ts` reconoce hasta dos clubes en el titular (o en el resumen) dentro de la competición de la etiqueta del portal. Sin club ni competición claros no hay enlace. Tampoco en fútbol femenino, juvenil o filial, porque las estadísticas serían de otro equipo, ni en notas de fallecimientos, delitos o enfermedad, ni en las recuperadas del archivo.
- La lista de clubes es fija: hay que revisarla al empezar cada temporada. `tests/analytics-news-link.test.ts` falla si no coincide con los archivos.
- **Categoría Fútbol y sus etiquetas:** la primera página muestra la invitación de la portada (`HomeAnalytics`), con la liga de la etiqueta primero cuando tiene estimación de título (`REGION_LEAGUE`).
- **Fútbol · España:** la primera página lleva 12 notas menos y, al final del listado, la sección de EL KELBYS. `regionPageWindow` corre la paginación para que ninguna nota se pierda ni se repita.
- **Comparador en vivo:** `LiveCompare` acompaña a cada marcador de En Vivo y Fútbol (`FootballFixtures compare`). El primer partido se abre solo; los demás, con un botón. El marcador sale del tablero y las cifras de `matchCompare`, calculadas con partidos anteriores: ni los goles ni el minuto las cambian. No llama a API-Sports.
- **Finales de respaldo:** un final confirmado por ESPN muestra su marcador en la página del partido con la misma nota de fuente que el tablero.
- **Adelanto del corresponsal en Fútbol:** la primera página de Fútbol y de cada etiqueta invita a la sección de El Kelbys. `teaserStyle` (`src/lib/bureau-teaser.ts`) alterna tarjeta lateral, cartel entre noticias y franja final; España siempre usa la franja.

## Brasileirão, Libertadores, Sudamericana y Saudi Pro League
- Archivos `71.json`, `13.json`, `11.json` y `307.json`: 1,834 marcadores de las temporadas 2025 y 2026 (Arabia, 2025/26 y 2026/27 hasta el 21 de diciembre). Fuentes: Wikipedia (CC BY-SA 4.0, con la revisión exacta de cada artículo en `blob`), OpenFootball (CC0) y Jingbifen (CC BY 4.0, solo contraste y descansos). Los cuatro archivos se distribuyen con CC BY-SA 4.0: ver `archives/LICENSE-WIKIPEDIA.md`.
- Los totales de cada club coinciden con la tabla publicada. Libertadores y Sudamericana incluyen fases previas, grupos y eliminatorias, siempre con el marcador de los 90 minutos.
- **Noveno campo de cada fila** (opcional): la fuente confirma el marcador, pero no el día. Un número es la jornada; `"2026-02/2026-05"` son los meses. La fecha de esa fila solo sirve para ordenar y **nunca se muestra** (`when()` en `format.ts`). Afecta a 7 partidos de Brasil, 93 de Arabia 2025/26 y 69 de Arabia 2026/27.
- `FINISHED` en `football.ts` guarda el campeón de las temporadas terminadas: en lugar de probabilidades se muestra el campeón. Hay que quitar la línea al incorporar una temporada nueva y añadir la liga a `OUTLOOK_RULES`.
- Las cuatro no están en `ALLOWED_LEAGUES`: no hay marcadores en vivo ni próximos partidos de ellas hasta que se autorice ampliar la sincronización.

## Europa League y Conference League
- Archivos `3.json` y `848.json`: 551 marcadores desde la fase de liga 2025/26 (Europa hasta el 10 de diciembre y Conference hasta el 17 de diciembre de 2026). Fuente: Wikipedia (CC BY-SA 4.0); los 468 de fase de liga coinciden en marcador y descanso con Jingbifen (CC BY 4.0) y las 35 eliminatorias a doble partido, con su resumen publicado. Siete partidos con prórroga quedan fuera. No incluyen fases previas.
- Los clubes llevan el mismo nombre que en su liga o en la Champions para compartir ficha y escudo.
- `OUTLOOK_RULES.matches` es el número de partidos de la fase de liga (8 y 6). La de la Conference ya terminó: sus cruces se simulan con las reglas de emparejamiento hasta el sorteo del 15 de enero de 2027.
- En la Conference el modelo apenas iguala a la referencia (Brier 0.6138 frente a 0.6164, 79 partidos); la página lo avisa.
- `calendar-europa.json` sale de `scripts/update-calendar.mjs`. La Conference (848) no está en `ALLOWED_LEAGUES`: no hay marcadores en vivo de ella.

## Clubes y jugadores
- `bun scripts/build-profiles.ts [carpeta de caché]` rehace `catalog.json` con Wikidata (CC0) y las plantillas de Wikipedia. Sin menores, sin fotos ni datos económicos.
- Una plantilla se muestra desde el 60 % de jugadores identificados; por debajo del 85 % se avisa de cuántos faltan y no se calculan promedios.
- Un apellido compartido por dos fichas solo se asocia a una noticia si el texto nombra al club de una sola de ellas.

## Actualización semanal de resultados

Cubre Premier League, LaLiga, Serie A, Bundesliga, Ligue 1, Champions, Europa y Conference League. Sustituye a `update-analytics-archive.py`.

1. `node scripts/update-analytics.mjs --report informe.md` revisa sin escribir nada.
2. `node scripts/update-analytics.mjs --apply --report informe.md` escribe archivos, catálogo y próximos partidos.
3. `npx -y bun@1 scripts/build-analytics-outlook.ts` recalcula las estimaciones.
4. `npx tsc --noEmit`, `npx -y bun@1 test tests` y `npm run build` (en Windows, antes: `node scripts/fix-windows-build.mjs`).

Reglas:

- Un resultado entra solo si Jingbifen (CC BY 4.0) y Wikipedia (CC BY-SA 4.0) dan el mismo marcador. Si falta en una o difieren, queda en espera.
- Un resultado publicado nunca se reescribe. Si una fuente lo contradice, si una fuente deja de reconocer el 10% de lo publicado, si aparece un equipo o una sigla desconocida o cambia la licencia, esa competición (o todo el proceso) se detiene y el código de salida no es 0.
- Los partidos con prórroga quedan fuera, como en el resto del archivo.
- No publica nada: el cambio se revisa y se sube a `work` solo con autorización.

Fuera de este proceso: Saudi Pro League (Wikipedia no fecha todos sus partidos), Brasileirão, Libertadores y Sudamericana (temporada 2026 terminada). Al empezar una temporada nueva hay que actualizar `SEASON` y `scripts/analytics-sources.json`.
