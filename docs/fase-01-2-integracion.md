# DelDeporte · Fase 01.2 · 12 de diciembre de 2026

## A–C. Base y referencias

Repositorio fernandozeaproyectos-arch/deldeporteoficial. Lectura inicial y final de GitHub con dos cabezas. La copia de seguridad quedó limpia en feature/corresponsales-phase01-security. La rama local nueva feature/corresponsales-phase01-integration nace directamente de work en otro árbol. No se fusionaron ramas. Para identificar el commit de entrega usar `git log -1 --format=%H -- docs/fase-01-2-integracion.md`.

| Línea | SHA | Evidencia |
|---|---|---|
| Ancestro | 87a9d95a1dcd67941d0ca1a0a82b59475214bf92 | 2 commits exclusivos de main frente a 40 de work |
| main | ec52ad18c4c3b8f93d01e24feaa0ee703f55706a | Lectura de publicaciones e10d7ff y enlace de Maestros Joyeros ec52ad1, cubiertos por 50e86c9 y e9f119c en work |
| work | e9f119ce8573efe8017778290181690ca50fc0ce | Último SHA de Lovable. 115 archivos frente a main, +5916 y −1929. RSS, imágenes, vídeo, deporte, diagnósticos y siete migraciones adicionales |
| Seguridad | 48409ba2537c6244ab99c99a646a67351c504bc4 y d6164e11f53be58ed9b95439e0d07d848f6d809a | Dos commits sobre main, 45 archivos. Cuatro commits exclusivos frente a work contando los dos de main |

Sin avance de las referencias informadas en 01.1. work ya incluye fast-png 6.4.0, jpeg-js 0.4.4 y la configuración Lovable 2.28.0 frente a 2.26.5. Se conservaron esas versiones. Solo se añadieron sanitize-html 2.18.2, sus tipos 2.16.2 y PGlite 0.6.3. Bun 1.4.5 fue el instalador local, con 37 líneas añadidas al lock y reinstalación congelada. El lock npm heredado estaba desalineado. Se reconstruyó fijando temporalmente las versiones directas resueltas por Bun y restaurando los rangos. Las versiones directas coinciden. El cambio amplio del lock npm incluye 175 cambios de versión en entradas preexistentes y diferencias transitivas. npm ci --ignore-scripts instaló 684 paquetes con avisos de pares Tiptap y obsolescencia. La compilación validada utiliza Bun. Confirmar el instalador remoto antes del corte.

## D–E. Conciliación de los doce archivos comunes

- admin.functions.ts presentó conflictos de imports, comprobación de roles, guardado y acciones. Se conservaron el diagnóstico, la reserva RSS y la ejecución manual restringida a editor o administrador. Las escrituras del CMS usan el JWT del actor. La creación fija atribución, editar conserva la firma y la reasignación exige motivo. Se conservaron envío, listado personal y control de fotos.
- noticia.$slug.tsx combina vídeo, portada verificada, firma y sanitización del cuerpo tras extraer el vídeo. Conserva la clase móvil. og/$slug.ts exige publicación y lee el estado de imagen. Eran los otros dos conflictos de Git.
- ArticleEditor, admin.index y tipos Supabase conservan metadatos de portada, roles y campos de ambas líneas. El botón RSS depende del permiso de publicación. articles.functions conserva portada combinada, consulta pública y lista explícita de columnas con image_status.
- generate-news mantiene la implementación de work con filtros de origen. reprocess-ig-covers sigue inerte en GET y POST y requiere autenticación. sync-instagram autentica y etiqueta las altas automáticas. package.json y bun.lock se conciliaron según el apartado anterior.
- Se preservan los módulos de resultados, calendario, posiciones, chat, SEO, portada, CMS, Media Kit, revista, publicidad y enlaces. La evidencia incluye comparación de código, pruebas de rutas y compilación. Faltan recorridos completos con proveedores reales.

## F–G. RSS y seguridad

Reserva de 10 minutos con propietario UUID, renovación cada minuto y comprobación antes de escribir, liberación en finally y recuperación por expiración. Un proceso antiguo no libera la reserva nueva. Se respetan las ventanas de 35/85/95 segundos para búsqueda, inicio de artículo y mantenimiento, las reglas de idioma, vigencia, calidad, duplicados, prioridades y el régimen de work sin cupo editorial adicional. Sin cambios de frecuencia o volumen. La comprobación de reserva y la escritura son operaciones separadas.

Las revisiones históricas sin clasificación conservan el flujo por firma. Las explícitamente automatizadas también. Una coincidencia original o de redacción bloquea la reutilización. La escritura revalida estado, firma, origen, versión y marca de original. El registro de portadas mantiene los originales para detectar duplicados y los excluye de reparación y restauración. Se filtran también el reprocesado y la cola social automática. El trigger protege originales frente a service_role. Conservar la programación editorial explícita por SQL.

Se mantienen contributor aislado, restricciones por rol y sesión vigente, asignaciones y JPEG privados, auditoría de autoría, RLS, límites de MCP e Instagram y proyección pública. Fotografía sola no crea artículos ni publica. Los roles combinados siguen la matriz de 01.1.

## H. Esquema conectado

Lectura por Lovable sin extraer tokens, comandos, contenido privado ni cuentas. Las 11 huellas SHA-256 Drizzle 0000–0010 coinciden en orden. 0004 y 0005 tienen la misma huella. 0004/5 pueden reconfigurar cron y arrancarlo, 0007 retira el límite y puede invocar el comando activo. No repetir estas migraciones. pg_net y pg_cron presentes. Realtime publica chat_messages. Las tres funciones de reserva y publish_scheduled_articles son SECURITY DEFINER sin EXECUTE para anon ni authenticated. Hay 16 políticas que usan app_private.has_role, incluidas Storage, artículos y chat. Preservar firma, propietario, permisos y search_path al sustituirla. En el historial local las políticas de Storage de 20260612220152 pueden impedir eliminar public.has_role en 20260804234009.

Supabase tiene 42 versiones registradas frente a 68 históricas locales. Coinciden 36 identificadores. Los seis exclusivos del servidor son 20260609223235, 20260609225054, 20260614020554, 20260615201421, 20260720045919 y 20260720053501. Hay 32 exclusivos locales. Comparar definiciones y efectos antes de clasificar diferencias de segundos. No reproducir la historia ni marcarla aplicada en bloque. 20260609223237 y 20260610212304 duplican definiciones. 20260806205325 contiene una asignación administrativa específica y ya figura registrada. No repetirla.

El esquema conectado incluye author_id, image_status y las columnas de sesión necesarias. Faltan contributor, is_original, content_origin, created_by, approved_at y el bucket editorial-private. No es compatible todavía con la rama. El laboratorio heredó 65 de 68 históricas adaptadas, Drizzle 0000–0003 y las tres migraciones de seguridad. Se ensayaron las definiciones 0004–0010 con cron simulado y ejecución dinámica sustituida por NULL solo en memoria. Se añadió 20261212000400 para permitir la lectura de image_status bajo RLS. Sin cambios en SQL histórico. Falta ensayo desde una réplica exacta y saneada en el orden real.

## I. Evidencia y reproducción

| Entorno | Resultado |
|---|---|
| work antes de intervenir | 202 Bun + 36 Vitest = 238 |
| d6164e1 sin cambios | 142 Bun + 36 Vitest + 11 integración simulada + 13 PGlite = 202 |
| Integración final | 223 Bun + 36 Vitest + 11 integración simulada + 13 PGlite = 283. Cero fallos |
| PostgreSQL 17 local | Dos conexiones simultáneas, una sola adquisición, renovación y liberación por dueño, expiración y recuperación correctas |
| Auth, PostgREST y Storage locales | 12/12 de la matriz de 01.1 con identidades ficticias, incluida sesión revocada y escritura directa denegada |
| Chromium local | 7 flujos de rol, foto y CMS. 4 controles de HTML SSR y diseño hidratado a 375 y 1366 px |
| HTTP local | 26 respuestas 401 esperadas en 13 combinaciones de método y ruta, sin token y con JWT de usuario |
| MCP | Cuatro herramientas por tres perfiles denegados. JWT local y contexto de transporte simulado |
| Construcción | tsc --noEmit, Vite cliente y SSR, Nitro. Avisos de módulos Node externalizados por PostCSS, directivas de módulos y validadores obsoletos |

Las suites se solapan. En la integración se adaptó la comprobación de reprocess-ig-covers al contrato inerte de work, exigiendo autenticación, cero procesados y ausencia de consultas o fetch. Se volvió a ejecutar la prueba antigua en la rama intacta. Las pruebas de navegador y MCP precedieron al último ajuste de visibilidad del botón y compatibilidad POST. Se repitieron los hooks y la suite final. No se probaron publicaciones, proveedor social, renovación de token, cron real ni llamadas pagas.

Procedimiento en copia sin .env y sin credenciales, con herramientas de prueba aisladas y acceso externo bloqueado para la aplicación.

1. Instalar con `bun --no-env-file install --ignore-scripts --frozen-lockfile`. Ejecutar `bun --no-env-file test $(grep -l bun:test tests/*.ts | grep -v editorial-integration)`. Ejecutar por separado `bun --no-env-file test tests/editorial-integration.test.ts` y `node --test tests/editorial-db.test.mjs`.
2. Usar Vitest 5.1.2 externo con envDir false, alias @ a src y únicamente news-capture, news-spanish-language y post-ai-validation de tests. Ejecutar tsc --noEmit y vite build con los binarios instalados.
3. En un PostgreSQL desechable independiente crear una base vacía rss_lab_disposable, solo loopback, usuario local postgres y pg de Node disponible. Ejecutar `node tests/rss-lease.local.cjs PUERTO_LOCAL` una vez por base vacía. Solo carga las tres definiciones, sin bloque cron.
4. Para las API seguir docs/fase-01-1-validacion.md, crear perfiles ficticios y bloquear salidas. Probar anon, sin rol, dos colaboradores, fotografía, redacción, editor, admin y combinaciones. Verificar aislamiento cruzado, estados, asignación y retirada, cierre de sesión y acceso a JPEG. Probar las denegaciones de cada método con ambos tipos de solicitud. No copiar datos reales ni las rutas auxiliares de navegador al producto.

## J–K. Lovable y automatizaciones

[Proyecto](https://lovable.dev/projects/846ae50b-798c-4b04-8246-0c61e748f57d) · [Preview](https://id-preview--846ae50b-798c-4b04-8246-0c61e748f57d.lovable.app). Lovable informa publicado, sin URL publicada en la respuesta. latest_commit_sha coincide con work. Es evidencia de la línea de desarrollo. Quedan por verificar selector de rama, sincronización automática, SHA desplegado, configuración de publicación y diferencias de Preview con producción. GitHub Actions devolvió cero ejecuciones push y schedule para ambas puntas. Supabase habilitado. No se verificó aislamiento de Preview respecto de la base conectada, respaldo, PITR ni entorno gestionado de ensayo.

Consulta del 12/12/2026 alrededor de 08:07 UTC. Zona cron GMT. Los seis jobs activos registraron succeeded en SQL. En pg_net eso acredita el encolado, sin garantizar la respuesta HTTP. Los tres destinos HTTP editoriales usan lovable.app. B significa Authorization Bearer privado comprobado por authorizedRssRequest en la integración. Se confirmó presencia no vacía de rss_cron_token y referencia por nombre en el job 10 sin mostrar su valor.

| Proceso | Programador y última ejecución UTC | Contrato de integración, riesgo y transición |
|---|---|---|
| generate-news y ciclo RSS | pg_cron 10 GET cada 30 min, 08:00, B referenciado, 180 s | GET/POST B. Riesgo alto por cierres incompletos. Mantener único job, validar reserva y correlación HTTP. La acción del panel comparte reserva |
| refresh-images | pg_cron 3 POST diario 04:30, missing=1, sin Authorization | GET B y nuevo POST B limitado a missing=1 sin poda. Alto riesgo de 401. Validar cabecera y lote ficticio antes del corte |
| publish-instagram | pg_cron 11 POST 02, 13, 18 y 23 h, última 02:00 sin Authorization | GET/POST B. Alto riesgo de 401 y duplicación al reintentar. Confirmar identificador remoto antes de repetir |
| reprocess-articles | Sin job visible ni última ejecución conocida | GET B. Riesgo de 401 manual. Probar lote sintético sin originales |
| reprocess-ig-covers | Sin job visible ni última ejecución conocida | GET/POST B. Inerte. Verificar que devuelve cero y actualizar clientes antiguos |
| sync-instagram | Sin job visible ni última ejecución conocida | GET/POST B. Evitar importación repetida. Probar identificadores duplicados con doble local |
| refresh-ig-token | Sin job visible ni última ejecución conocida. Frecuencia semanal sugerida en código | GET/POST B. Riesgo de expiración. Identificar responsable y un único renovador |
| Publicación programada | pg_cron 4 SQL cada minuto, 08:07 | publish_scheduled_articles con privilegios del ejecutor. Verificar hora, aprobación y una sola transición por artículo |
| Fútbol y chat | pg_cron 12 GET cada 5 min, 08:05 y 13 GET cada 2 min, 08:06 | Sin Bearer observado. Fuera del cambio. Conservar y vigilar respuestas |

## L–M. Bloqueos y evidencias pendientes

En 24 horas hubo 48 registros RSS, 13 finalizados con 19 publicaciones, 22 en publicando con 52 publicaciones contabilizadas y 13 en running. Son contadores del log, no un recuento deduplicado. Ninguno registró error en su columna. Hay 502/503 en pg_net en minutos coincidentes con varias tareas. No se puede atribuir cada respuesta al RSS con esa coincidencia. Correlacionar ID de petición y ejecución, registros de función, expiración de reserva y cierre. No relanzar ciclos a ciegas. Los jobs 3 y 11 carecen de Authorization y quedarían bloqueados. No se modificó ninguno.

Solo se necesitan evidencias de lectura para un eventual corte. Los nombres de menús son rutas orientativas porque el conector no muestra la interfaz ni el identificador del panel de Supabase.

1. [Lovable](https://lovable.dev/projects/846ae50b-798c-4b04-8246-0c61e748f57d) → Settings → GitHub. Captura de repositorio, rama activa y sincronización para determinar qué cambios llegan a Preview.
2. Mismo proyecto → Publish → historial de publicaciones y detalles de la última compilación. Captura de dominio, revisión, fecha, publicación automática y línea del instalador para identificar el artefacto de retorno y el lock efectivo. No pulsar Update ni Publish.
3. [Supabase](https://supabase.com/dashboard/projects) → proyecto asociado → Database → Backups y Branching, si están disponibles. Si es gestionado, consultar el panel Cloud del proyecto Lovable. Captura de fecha, retención, PITR y disponibilidad de entorno independiente para ensayar restauración. Sin crear recursos.
4. Mismo proyecto Lovable → Cloud → Logs o panel de ejecución del alojamiento. Captura filtrada por generate-news en los turnos 07:00, 07:30 y 08:00 UTC del 12/12, solo hora, estado, duración e identificador de solicitud para investigar los cierres. Omitir cabeceras, comandos, cuerpos, secretos, cuentas y datos personales.

## N. Procedimiento futuro, sin ejecutar

1. Exigir autorización independiente. Registrar SHA realmente publicado, artefacto, configuración y esquema, propietarios, políticas, grants, triggers, jobs y estado de colas. Verificar respaldo consistente de PostgreSQL y objetos de Storage, restaurarlo en entorno aislado y comprobar recuperación puntual.
2. Comparar el catálogo restaurado e historial por efecto. Aislar cron y red. Conservar Drizzle ya instalado. Revisar las 16 políticas dependientes de has_role con la sesión activa y los permisos de Storage y chat. Probar la nueva proyección y clientes antiguos. El cliente que usa SELECT * puede fallar al restringir columnas. Preparar primero una versión puente con proyección explícita y sin campos futuros. Evitar servir simultáneamente versiones incompatibles.
3. Ensayar primero 20261212000100, confirmar la transacción del enum y después 00200, 00300 y 00400 en orden dentro de un corte coordinado con la aplicación. Verificar RLS, funciones, privilegios, bucket y caché PostgREST. Mantener sin clasificar históricos ambiguos. No conceder roles por inferencia. Ensayar tiempos y bloqueos. Sin convivencia segura usar ventana autorizada entre ciclos y drenar reservas sin forzar su liberación.
4. Mantener de momento la referencia privada RSS. Preparar en ensayo la cabecera de los jobs 3 y 11 mediante referencia segura del servidor. Verificar destino, método, horario, autenticación y rechazo de claves públicas con dobles sin salida. No duplicar tareas ni imprimir cabeceras. A futuro separar credenciales por servicio con aceptación temporal acotada y retirada gradual de la compartida bajo otra autorización.
5. Validar lector anónimo, roles, móvil, enlaces, portada, fotos, calendario, chat, Instagram simulado, cola SQL y dos ciclos completos con reserva única y cierre. En un corte autorizado observar 401, 403, 5xx, latencia, pendientes, duplicados y continuidad de publicaciones durante al menos 24 h. Detener el avance ante accesos indebidos, fallos de cierre o de autenticación.
6. Reversión bajo autorización. Detener escrituras afectadas y conservar el punto de corte. Exportar diferencias de artículos, aprobaciones, historial de autoría, sesiones, fotos, objetos y publicaciones sociales posteriores. Mantener RLS y usar el artefacto puente compatible. Restaurar configuración de jobs una sola vez tras drenar y reconciliar peticiones en vuelo. Revertir funciones y grants solo con SQL inverso ensayado y revisado. Si hace falta restaurar el respaldo, hacerlo primero aparte, reconciliar por ID, fecha y huella, validar referencias y preservar datos nuevos antes de redirigir tráfico. No borrar originales, enum ni auditoría para retroceder código. No reenviar publicaciones ya aceptadas por Instagram.

## O–R. Dictamen

Sin servicios contratados ni costes adicionales solicitados. Código, pruebas y documento quedan en un commit local independiente. No se recomienda iniciar la Fase 02 hasta resolver cierres RSS, transición de credenciales, identificación del artefacto y ensayo de migración y recuperación. Ningún push, despliegue, publicación, migración remota, modificación de credenciales, cambio de rama vinculada ni ajuste de cron. Producción solo se consultó en lectura.
