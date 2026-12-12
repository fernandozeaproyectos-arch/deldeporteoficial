# Fase 01.1 · Evidencia local del 12 de diciembre de 2026

**Pendiente de validación integral.** Base local 48409ba, derivada de main ec52ad1. La versión de Lovable consultada coincide con work e9f119c. No se fusionaron las ramas. Las diferencias entre main y work afectan 115 archivos, incluidos el motor RSS, CMS, portada, autenticación de Preview y Drizzle. El último commit de Lovable no identifica por sí solo el artefacto publicado.

## Autorización

| Identidad | Alcance |
|---|---|
| Anónimo o sin rol | Publicaciones públicas. El usuario autenticado conserva su perfil. |
| contributor | Borradores propios, envío a revisión y fotos privadas del borrador propio. Sin CMS, IG ni MCP editorial. |
| fotografo | Lectura pública y material concedido a su UUID en article_photo_access. Fotos propias en el depósito privado, con o sin borrador asignado. Sin CMS ni escritura de artículos. |
| redactor | Lectura interna, edición propia de borradores y revisiones que siguen sin aprobarse, imágenes del CMS. Sin aprobación ni Instagram. |
| editor | Edición, aprobación, programación, publicación, reasignación con motivo, permisos de fotografía y distribución manual. |
| admin | Funciones del editor y gestión de roles. |
| Servicio | Trabajo de mantenimiento autorizado. No modifica originales mediante escritura ordinaria con service_role. El propietario SQL y funciones de privilegios elevados se revisan aparte. |

Las funciones del equipo se suman por operación. Fotografía más redacción permite redactar y gestionar fotos sin publicar. La combinación de contributor con cualquier otro rol falla de forma cerrada. El cierre de sesión corta los permisos editoriales aunque el token local no haya caducado. Las sesiones OAuth sin session_id válido requieren ensayo independiente. El alta de usuario no otorga administración por coincidencia de correo. No se alteraron roles históricos.

El acceso explícito se concede o revoca por editor o administrador insertando o eliminando la pareja artículo/fotógrafo en article_photo_access. La asignación no confiere edición. La referencia de archivo privado deriva del usuario y UUID generados en servidor. Las políticas impiden escrituras directas del cliente al depósito privado. El servidor decodifica JPEG y vuelve a codificar sólo píxeles. Acepta hasta 5 MiB, 4 megapíxeles, 4096 píxeles por lado y 50 fotos vinculadas por propietario. La RPC vuelve a comprobar el permiso y bloquea la fila. Tras enviar a revisión no se puede retirar ni añadir una imagen vinculada. Las fotos privadas no se convierten automáticamente en portadas. Las coberturas futuras necesitan una asociación propia y autorización equivalente. Pendientes la interfaz, promoción editorial, cuota global, control de frecuencia y conciliación de objetos huérfanos si falla una operación de Storage o se elimina el artículo. La desvinculación SQL y el borrado físico no forman una transacción común.

## Laboratorio

El intento con Supabase CLI 3.6.0 y Docker 29.9.2 se interrumpió por límites de descarga y espacio del controlador VFS. Alternativa local gratuita, sin importar el archivo de entorno del sitio:

- PostgreSQL 17.12, GoTrue 2.199.0 con 78 migraciones de Auth, PostgREST 16.7 y Storage API 1.106.5 con archivos locales. Procesos en loopback, adaptador HTTP local para las tres API, claves generadas exclusivamente para el ensayo, nueve usuarios ficticios. Se recompiló fs-xattr de Storage para la libc local.
- El laboratorio definió los roles base, los permisos del esquema Storage, auth.uid y auth.role para los claims de PostgREST. No reproduce Kong ni todas las configuraciones de Supabase gestionado. pg_cron y Realtime se representaron con objetos locales, sin programador activo. pg_net no se instaló. No se ejecutaron envíos externos.
- Se ensayaron 65 de las 68 migraciones Supabase anteriores y las cuatro Drizzle de main con esas adaptaciones. Los archivos 20260609223237 y 20260610212304 repiten article_category y otras definiciones. Se excluyó 20260806205325 porque asigna un rol a una identidad real ausente en el ensayo. Para ejecutar 20260804234009 hubo que retirar sólo en el laboratorio las tres políticas de escritura de Storage de 20260612220152 referidas a public.has_role. No se debe solucionar en producción mediante DROP CASCADE.
- Se aplicaron las migraciones 20261212000100 y 20261212000200 en orden y luego 20261212000300. El último ajuste de sesión y roles combinados se comprobó también de forma incremental en PostgreSQL y desde cero en PGlite. No se dedujo ningún autor ni origen para las noticias históricas. Se comprobó que anon no tiene EXECUTE sobre las cuatro RPC de escritura y consulta editorial propias.
- Las siete migraciones Drizzle 0004–0010 de work se ensayaron en una transacción revertida con cron inerte y comando local sin red. 0004, 0005 y 0007 contienen posibles ejecuciones inmediatas. El ensayo SQL no valida el mecanismo productivo de ejecución, el orden real ni la equivalencia de ramas.

## Pruebas

La suite local de la fase previa se volvió a ejecutar. Las expectativas del rol fotográfico se ajustaron al nuevo contrato. Se agregaron cinco casos Bun, incluidos recodificación, límites, roles múltiples, HTML y multimedia. Se mantienen procesos Bun separados para los módulos con mocks.

| Grupo | Aprobadas | Fallidas |
|---|---:|---:|
| Bun, lógica y controles de código | 142 | 0 |
| Vitest, regresión | 36 | 0 |
| Bun, adaptadores simulados | 11 | 0 |
| PostgreSQL PGlite, esquema parcial y sesiones simuladas | 13 | 0 |
| Total de pruebas versionadas | 202 | 0 |

Además se hicieron ensayos del laboratorio temporal, excluidos del total anterior:

1. Doce casos con Auth, PostgREST y PostgreSQL locales. Lectura anónima y sin rol, aislamiento A/B, datos y roles, concesión y revocación fotográfica, estados y firmas, roles compatibles, conflicto de roles, retirada de rol con sesión existente, servicio RSS, reasignación administrativa, escritura directa de Storage y cierre de sesión. Todos pasaron.
2. Siete casos en Chromium con los handlers TanStack mediante ruta de prueba temporal. Rechazo de CMS e Instagram, JPEG inválido, carga y lectura privada, aislamiento entre titulares, bloqueo por revisión, alta y retirada por fotógrafo y lectura editorial del CMS. La ruta temporal y las cuentas del ensayo no forman parte de la aplicación.
3. Lectura de archivo privado confirmada para titular y editor. Rechazada para segundo colaborador, fotógrafo sin acceso, lector y combinación incompatible.
4. Cuatro herramientas MCP rechazaron tres identidades cada una, con JWT locales válidos y contexto MCP de prueba. No se verificó el intercambio OAuth externo.
5. Las siete rutas de automatización rechazaron sin credencial y con JWT de colaborador las 22 combinaciones de método y autorización ensayadas. Prueba positiva con credencial local de reprocess-ig-covers sin material y ejecución de publish_scheduled_articles sobre una fila sintética dentro de una transacción revertida. No hubo generación de noticias desde fuentes reales, publicación social ni rotación de tokens externos.
6. Chromium, anchos de 375 y 1366 píxeles. Respuesta SSR 200 sin JavaScript y marcado de tablas, citas, encabezados, listas, enlaces, imágenes, formatos y video con subtítulos. Hidratación y ancho del cuerpo verificados en ambos tamaños. La muestra es sintética. No prueba reproducción de archivos externos, fidelidad de todo el archivo histórico ni dispositivos físicos. Los iframes arbitrarios siguen excluidos.
7. tsc --noEmit y vite build aprobados sin variables productivas. Bun 1.4.5 con bun.lock congelado. No se regeneró package-lock.json, ya desalineado. No hay confirmación de instalador ni proveedor de producción. jpeg-js 0.4.4 ya figura en work y se añadió en esta rama.

## Transición sin retirar autenticación

Los siete hooks HTTP llaman a authorizedRssRequest y esperan Authorization Bearer con el secreto privado identificado como rss_cron_token en app_secrets. Sólo se verificó esa exigencia en el código de la rama local. No se conoce la configuración instalada. Conservar los controles y revisar el alcance de la credencial compartida antes de distribuirla a otros programadores.

| Proceso | Método | Evidencia histórica y riesgo |
|---|---|---|
| refresh-images | GET | deldeporte-refresh-images al minuto 15. Llamada histórica sin prueba de Bearer privado. Riesgo alto de 401. |
| reprocess-articles | GET | Sin programador confirmado. Revisar herramientas manuales y lotes pendientes. |
| reprocess-ig-covers | GET | Sin programador confirmado. Probar primero con lote vacío. |
| publish-instagram | GET y POST | Sin programador confirmado. Bloquear duplicados y probar con adaptador sin publicación antes del corte. |
| sync-instagram | GET y POST | Sin programador confirmado. Verificar importación idempotente y cuentas autorizadas. |
| refresh-ig-token | GET y POST | El código recomienda renovación semanal. Confirmar vencimiento y responsable. Evitar una doble rotación. |
| generate-news y RSS | GET y POST | Hay referencias históricas a intervalos de 2 h, 3 h, trabajos del Mundial posteriormente retirados y un cambio por ID a 30 minutos. work contempla 30 minutos. Verificar la tarea efectiva y sus parámetros. Mantener una única ejecución y el bloqueo de concurrencia de la versión elegida. |
| publish_scheduled_articles | SQL cada minuto según migración | pg_cron ejecuta la función con permisos del propietario. Verificar zona, propietario, ejecución única y último resultado. No necesita Bearer HTTP. |

1. Obtener lista autorizada de tareas sin secretos, con nombre, método, destino, periodicidad, tipo de autenticación, activo, última respuesta y responsable. Revisar también integraciones externas y disparadores en GitHub y Lovable.
2. Conciliar work y main en un ensayo independiente. Verificar diarios de migración, políticas y dependencias, estado de los buckets, sesiones y propietarios SQL. Separar los arranques RSS inmediatos del cambio de esquema. Ensayar copia de seguridad y restauración.
3. En un entorno de prueba, preparar primero los llamadores con la referencia al secreto en su almacén seguro. Comprobar recepción de cabecera y éxito sin efectos externos. Si la versión anterior no admite la cabecera nueva, probar el cambio coordinado a un destino de ensayo paralelo. No permitir una ruta sin autenticación.
4. Sólo tras nueva autorización coordinar migraciones y aplicación con una ventana controlada. Evitar doble ejecución. Comprobar 401/403, errores, duración de lotes, pendientes, imágenes, publicaciones y vigencia de tokens. No habilitar cuentas si hay fallos.
5. Ante fallos, detener los emisores afectados, conservar colas e historial y volver al artefacto compatible. Restaurar la instantánea si se precisa tras guardar los cambios posteriores. No eliminar fotos ni historial de firmas para revertir. Reconciliar sólo las operaciones faltantes. Un revert de Git no revierte PostgreSQL ni Storage.

## Preparación de la fase siguiente

profiles y user_roles admiten ampliación y las referencias mantienen separada la autoría de la cuenta editora. Falta modelar invitaciones, estado, datos profesionales y permisos de gestión. Una suspensión debe retirar roles y revocar sesiones conservando perfiles y noticias. No se han creado esos flujos, coberturas ni cuentas reales.
