# Corresponsales de DelDeporte

## Vistas

- /corresponsales reúne los perfiles y proyectos visibles. /corresponsales/el-kelbys y /proyectos/desde-madrid-con-el-kelbys se resuelven por identificador. La portada muestra el proyecto y hasta tres entregas del corresponsal destacado.
- /mi-redaccion permite preparar textos, adjuntar JPEG privados y vincular vídeos de YouTube. Guardar el borrador antes de subir fotos. Los vídeos y Shorts requieren una URL válida. Tras el envío, el contenido queda bloqueado hasta la devolución del editor.
- /admin/corresponsales da a editores y administradores la cola, los totales de las últimas 250 entregas y la revisión. Las fotografías privadas se muestran mediante enlaces de cinco minutos. Solo la portada seleccionada queda accesible al público mientras la noticia siga publicada y aprobada. La aprobación conserva la firma. La devolución requiere comentarios.
- Solo administración gestiona perfiles, proyectos, permisos e invitaciones. Crear el perfil, completar foto mediante URL HTTPS con derechos de uso, biografía y enlaces. Generar el enlace para una cuenta sin roles y compartirlo por canal privado. La aceptación requiere correo confirmado coincidente y sesión vigente. Caduca a los siete días. Se puede anular y generar otro. Suspender el acceso conserva la cuenta asociada y la firma histórica. La visibilidad del perfil es independiente de la publicación de cada noticia.

## Demostración independiente

Ejecutar desde la raíz con las dependencias del proyecto instaladas.

```sh
node_modules/.bin/vite build --config demo/vite.config.mjs
node_modules/.bin/vite preview --config demo/vite.config.mjs --host 127.0.0.1
```

La entrada independiente reutiliza los componentes del producto con navegación de muestra. Los adaptadores son locales, sin credenciales ni llamadas a la base. Los ejemplos nunca se insertan en artículos. No introducir datos personales. Cambiar de página reinicia el estado. Los cambios administrativos, subidas y publicación quedan desactivados. No incluir demo/dist en la entrega pública.

## Puesta en marcha futura

Requiere autorización independiente. Aplicar el procedimiento de respaldo, retorno y ensayo de docs/fase-01-2-integracion.md. Verificar primero en una réplica el catálogo, permisos y versiones. Aplicar una sola vez las migraciones de seguridad 20261212000100 a 00400 en orden, luego 20261212000500_correspondents.sql. Recargar el esquema de PostgREST. La última crea perfil y proyecto ocultos, sin cuentas, contactos ni contenidos de ejemplo. Validar los flujos con roles independientes antes de habilitar el perfil, el proyecto y la primera publicación. Verificar conservación de atribución y probar la suspensión. Ante una reversión detener nuevas altas y preservar los nuevos registros, archivos privados y firmas junto al histórico.

## Automatizaciones

La reserva exclusiva sigue siendo de diez minutos. Al adquirirla se marcan como interrumpidos los registros abiertos anteriores a esa ventana en running o publicando. La hora de cierre recuperada es la de conciliación. Se preservan contadores y no se repiten publicaciones. El cierre normal reintenta una escritura mínima ante error del diagnóstico. Los procesos terminados por el alojamiento requieren el siguiente ciclo para conciliar. Si falla el inicio del log, se genera un aviso sin parar la generación. Contrastar los siguientes ciclos con registros HTTP del alojamiento y confirmar la causa de los errores 502/503.

Antes del cambio de versión, verificar en un entorno aislado el destino HTTPS controlado, método, cuerpo y horario de cada job. Para refresh-images mantener POST con missing=1 y sin prune. Para publish-instagram mantener el POST y cuerpo actual. Usar Authorization Bearer generado en servidor mediante referencia privada y sin imprimir valores. Si existen image_refresh_cron_token o instagram_publish_cron_token, cada uno sustituye la clave compartida únicamente para su propio hook. Si no existen se conserva rss_cron_token. No crear claves específicas antes de coordinar los jobs. Comprobar primero con dobles sin salida, incluyendo 401 ante token equivocado. Mantener un solo programador por tarea y verificar respuesta HTTP, reserva y cierre. No cambiar frecuencias, límites, credenciales ni horarios como parte de la instalación del código.

## Lanzamiento audiovisual · actualización del 12 de diciembre

Esta sección actualiza la guía inicial. La acción Publicación rápida en ambos paneles admite archivo o enlace, descripción breve, proyecto, cobertura, deporte, fecha, firma y miniatura. Admite artículo, fotografía, vídeo y directo. Los proyectos admiten temas separados por comas, marca, enlace, imagen y fechas de patrocinio inclusivas en UTC. El número de piezas en la muestra reciente es una estadística editorial, sin seguimiento personal ni medición de audiencia.

### Pruebas y datos

La vista privada usa el HTML de lectura del sitio del 12 de diciembre, sin ejecutar scripts del sitio ni conectar sus API de escritura. Los artículos, Revista y marcadores de esa captura son estáticos. La demo local necesita una copia saneada en assets/edition.js que defina window.edition con header, footer y pages por ruta, con un div bureau-root al final del main de portada. Solo se admite la captura de confianza, sin scripts, formularios, iframes ni manejadores de eventos. Los recursos de esta copia privada no se incluyen en el producto. Para la prueba de reproducción se generaron patrones de cuatro segundos en assets/360x640.mp4 y assets/640x360.mp4 mediante testsrc2 de FFmpeg y libx264. No son grabaciones de EL KELBYS. Los cambios simulados se pierden al navegar. No enviar datos personales. Los enlaces externos abren el servicio de origen.

En una copia aislada con la nueva migración se validaron la carga, miniatura, aprobación, firma, reproducción y la separación de archivos privados. Probar también rechazo de autor distinto, URL inválida, sesión revocada y transición de directo sin confirmar. En el laboratorio se comprobó la autenticación del cron de Instagram mediante dry=1 y la de imágenes con missing=1 sobre 13 filas que ya tenían imagen. Ninguna operación real en redes. Las pruebas sociales unitarias verifican las rutas oficiales y la alternativa de apertura, sin acreditar la disponibilidad de un vídeo concreto. Referencia de TikTok https://developers.tiktok.com/doc/embed-player/ para publicaciones. Para LIVE se conserva el enlace oficial. Los directos requieren confirmación humana, hora válida y vencimiento. El cliente comprueba el intervalo cada cinco segundos y refresca el directorio cada treinta. No se consulta disponibilidad privada ni se retransmite señal.

### Límites, archivos y operación

El administrador puede ajustar los límites en /admin/corresponsales, en «Límites de vídeo». El máximo inicial es de 2000 MB decimales (2 000 000 000 bytes) y 60 minutos. Se comprueban antes de firmar y al finalizar. El límite físico de dispatch-media se mantiene en 2 GB. El bucket article-images de 20 MB no cambia. Un archivo descartado antes de registrar dispatch_files puede ocupar espacio. Conciliar periódicamente los objetos con dispatch_files, sus propietarios y los borradores antes de cualquier limpieza. Conservar los originales por separado.

El navegador lee el archivo por bloques para identificarlo y envía bloques TUS de 6 MiB directamente a Storage. Al volver a seleccionar el mismo archivo desde la misma cuenta y navegador se consulta el último desplazamiento aceptado. Si Storage deja caducar la sesión, habrá que reiniciar la transferencia. Los datos del formulario deben volver a completarse si se cierra la pestaña. No guardar firmas en los registros. Verificar POST, HEAD, PATCH, exposición de Location y Upload-Offset por CORS, renovación de firma y lectura HTTP 206 en un entorno aislado del proveedor antes de habilitar las cargas.

Usar MOV o MP4 autocontenido H.264 en horizontal o vertical, preferentemente MP4 con audio AAC y faststart. Se comprueban las cabeceras localmente antes de transferir y de nuevo en el servidor. Se admite H.264 (avc1/avc3) y HEVC (hvc1/hev1) con aviso de reproducción limitada. Para máxima compatibilidad elegir H.264. Evitar MP4 fragmentado e índices mayores a 12 MiB. Si el archivo ya se transfirió, elegir el mismo original desde el mismo navegador y cuenta para repetir la comprobación. El servidor inspecciona rangos acotados, sin transcodificación. Para adelantar el índice de material compatible sin recomprimir, se puede ejecutar localmente `ffmpeg -i original.mov -map 0:v:0 -map 0:a:0? -c copy -movflags +faststart salida.mp4`. El reproductor no precarga el vídeo público. Las URL firmadas de vídeo permiten solicitar rangos durante 75 minutos y pueden seguir funcionando hasta vencer aunque se retire la publicación. Las fotos conservan 90 segundos en público y cinco minutos en privado.

La opción global de 2 GB por archivo no garantiza cuota ni transferencia gratuita. Cien reproducciones completas del máximo pueden transferir 200 GB, además de las miniaturas. No se ha contratado infraestructura adicional. Para limitar el consumo se pueden reducir los máximos o enlazar vídeos públicos existentes.

### Corte futuro y reversión

1. Identificar el artefacto actualmente servido y la sincronización de Lovable. Respaldar y ensayar restauración de datos, funciones, permisos, objetos y programadores. Comparar la réplica con el catálogo instalado. No repetir migraciones históricas ni iniciar ciclos.
2. Aplicar en ensayo 00100 a 00500 según el apartado anterior y después 20261212000600_quick_media.sql y 20261212000700_long_video.sql. Verificar permisos de Storage, ruta de carga, lectura parcial del vídeo, bloqueo de borradores, revisión y retorno. La migración completa las redes oficiales, sin activar el perfil. Ensayar también en Safari iOS y Chrome Android con un original autorizado.
3. Preparar la autenticación de los jobs 3 y 11 antes de activar la versión restringida. Mantener método, horario, parámetros y destino verificado. Seguir el procedimiento de automatizaciones anterior. Exigir 2xx HTTP y registros de fin RSS, sin duplicar el envío social. Probar el cambio de cliente y proyecciones en ventana coordinada.
4. Solo bajo autorización, repetir el procedimiento validado, habilitar perfil y proyecto con datos verificados y observar dos ciclos completos y las siguientes 24 horas. Ante fallo, pausar únicamente las operaciones afectadas, conservar nuevos datos y medios, recuperar artefacto puente y configuración previa y reconciliar identificadores de redes, colas y reservas antes de reanudar. No eliminar tablas, roles ni contenedores para revertir código.

### Criterios de aceptación del corte

- Bloquear el corte hasta confirmar renovación de Meta y una publicación programada en la cuenta oficial tras la caducidad registrada el 12 de diciembre de 2026. Vincular artículo, portada, texto e identificador de medio. No forzar envíos ni reintentar a ciegas.
- Tras el cambio, comprobar dos turnos consecutivos de RSS de media hora con cierre exitoso, título, cuerpo, categoría, origen y foto accesible en cada nueva noticia. Contrastar contadores con páginas públicas y descartar duplicados por origen y título. Si falta material elegible, ampliar la observación sin cambiar filtros.
- Revisar navegación y resultados en móvil y escritorio. Cargar un vídeo real privado, revisar autoría y permisos desde ambos paneles y comprobar que el borrador queda oculto al público.
- Verificar el siguiente envío social en la cuenta y cotejar su identificador único con el artículo. Vigilar 24 horas, incluidos los cuatro turnos sociales y la actualización de imágenes. Investigar todo turno sin registro y todo 429 o 5xx.
- Detener el avance ante pérdida de servicio, ciclo sin cierre pasado su plazo, fallo social, denegación inesperada o duplicado. Aplicar la reversión anterior si hay regresión. Ante exposición de contenido privado, cerrar el acceso afectado de inmediato y mantener las protecciones durante la reversión.

## Miniaturas de videos de YouTube

Aplicar `20261219000100_correspondent_thumbnails.sql` en la réplica y luego en producción según el procedimiento de corte. La función solo puede ejecutarla `service_role`: no otorga permisos de escritura a corresponsales o usuarios anónimos. La publicación rápida guarda la miniatura oficial (HD o alternativa) en el bucket privado `dispatch-media` si no hay portada. Las portadas cargadas manualmente tienen prioridad. Un fallo del proveedor no revierte una publicación.

En /admin/corresponsales, «Recuperar miniaturas de YouTube faltantes» revisa hasta seis publicaciones por ejecución, informa el resultado y no modifica títulos, autoría, fechas de publicación, videos ni portadas existentes. El cron privado de refresh-images con missing=1 hace la misma recuperación de forma periódica; también admite POST con correspondents=1 para ejecutar solo esta tarea. No cambiar horarios, claves ni destinos del cron. Una miniatura no disponible se vuelve a intentar después de 24 horas. TikTok e Instagram conservan el flujo de portada manual.

Verificar primero una miniatura existente, una faltante, un video no disponible y un Short; confirmar que el enlace de medios de un borrador devuelve 404 y que la función deniega anon/authenticated. Tras la instalación, comprobar en la API pública y en el Home el Short de EL KELBYS, y mantener intactas las portadas de los otros videos.

### Miniaturas de vídeo de corresponsales

YouTube y TikTok se procesan al enviar un vídeo y en el recuperador de publicaciones aprobadas sin portada. TikTok depende de que oEmbed oficial entregue una miniatura JPEG válida; no se almacenan enlaces CDN firmados ni se inventan portadas. El reintento es acotado (6 por ejecución, cada 24 horas por artículo). Se preservan las portadas manuales y se excluyen los directos. Los perfiles y el inicio de corresponsales muestran el reproductor original si la portada falta o falla, también para Reels y vídeo propio. Instagram requiere portada manual para tener miniatura estable. Aplicar la migración 20261220000300 antes de activar el nuevo servidor.

### Administración de colaboradores

En `/admin/corresponsales` el administrador entra directamente a Colaboradores. Usa «Nuevo colaborador» o «Editar perfil» en cada tarjeta; el identificador web se sugiere a partir de la firma y se puede ajustar antes de guardar. Los botones Publicaciones, Permisos, Invitar y Estadísticas abren la gestión correspondiente. Las altas nuevas usan inserción exclusiva para evitar sobrescribir un identificador existente. Las secciones Invitaciones, Publicaciones, Proyectos, Estadísticas y Herramientas reutilizan los flujos existentes. Los editores mantienen la cola de revisión sin altas ni permisos administrativos; los corresponsales mantienen Mi redacción sin cambios. No requiere migraciones de datos.

Las estadísticas de audiencia por corresponsal (vistas web, Instagram, TikTok y evolución de sus vídeos) en `/mis-estadisticas` son exclusivas del rol admin. Cada corresponsal ve solo las de sus propios vídeos en redes en `/estadisticas-redes` (ver docs/studio-y-analitica-redes.md). La ruta `/mis-estadisticas` y las consultas `correspondentStats` y `correspondentVideos` validan este rol. Mi redacción conserva solo el estado operativo de los contenidos (borrador, revisión, publicado) sin métricas de audiencia.
La migración `20261220000400_admin_only_correspondent_stats.sql` refuerza que las tablas de métricas existentes solo puedan ser leídas/escritas por el servicio; no elimina métricas ni altera el contador. Aplicar y verificar en la base antes de considerar cerrada la restricción de acceso directo.
