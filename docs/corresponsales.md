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

El contenedor privado dispatch-media usa Storage existente. DISPATCH_MIB permite 1–18 MiB y DISPATCH_SECONDS 1–600 s con valores predeterminados de 18 MiB y 120 s. Validar el límite de petición del proveedor antes de activar. Cada petición se procesa en memoria con límite. MP4 y MOV autocontenidos con pista AVC H.264 compatible. Sin transcodificación. Para HEVC o MOV no reproducible, exportar en MP4 H.264 con AAC y faststart desde el teléfono o usar FFmpeg local. Se admite miniatura automática o manual y se recodifica a JPEG. Los reintentos vuelven a enviar el archivo fallido. Las rutas públicas comprueban estado, aprobación y vínculo antes de redirigir a una URL firmada de 90 segundos. La previsualización privada usa enlaces de cinco minutos. Una URL ya emitida sigue siendo válida hasta vencer. Revisar objetos huérfanos de cargas abandonadas mediante conciliación con dispatch_files y artículos antes de cualquier borrado.

Consulta de lectura de metadatos de Storage, 9601 objetos y 3231,1 MiB declarados, un bucket con límite de 20 000 000 bytes. No se conocen la cuota disponible, tarifa, caché ni transferencia incluida. 100 vídeos al máximo añaden unos 1,76 GiB más miniaturas. 1000 reproducciones completas de un archivo de 18 MiB pueden transferir 17,58 GiB. Confirmar presupuesto y límites de petición y salida antes de activar cargas. Si no hay capacidad, usar enlaces de vídeos públicos en las cuentas existentes.

### Corte futuro y reversión

1. Identificar el artefacto actualmente servido y la sincronización de Lovable. Respaldar y ensayar restauración de datos, funciones, permisos, objetos y programadores. Comparar la réplica con el catálogo instalado. No repetir migraciones históricas ni iniciar ciclos.
2. Aplicar en ensayo 00100 a 00500 según el apartado anterior y después 20261212000600_quick_media.sql. Verificar permisos de Storage, ruta de carga, lectura parcial del vídeo, bloqueo de borradores, revisión y retorno. La migración completa las redes oficiales, sin activar el perfil. Ensayar también en Safari iOS y Chrome Android con un original autorizado.
3. Preparar la autenticación de los jobs 3 y 11 antes de activar la versión restringida. Mantener método, horario, parámetros y destino verificado. Seguir el procedimiento de automatizaciones anterior. Exigir 2xx HTTP y registros de fin RSS, sin duplicar el envío social. Probar el cambio de cliente y proyecciones en ventana coordinada.
4. Solo bajo autorización, repetir el procedimiento validado, habilitar perfil y proyecto con datos verificados y observar dos ciclos completos y las siguientes 24 horas. Ante fallo, pausar únicamente las operaciones afectadas, conservar nuevos datos y medios, recuperar artefacto puente y configuración previa y reconciliar identificadores de redes, colas y reservas antes de reanudar. No eliminar tablas, roles ni contenedores para revertir código.

### Criterios de aceptación del corte

- Bloquear el corte hasta confirmar renovación de Meta y una publicación programada en la cuenta oficial tras la caducidad registrada el 12 de diciembre de 2026. Vincular artículo, portada, texto e identificador de medio. No forzar envíos ni reintentar a ciegas.
- Tras el cambio, comprobar dos turnos consecutivos de RSS de media hora con cierre exitoso, título, cuerpo, categoría, origen y foto accesible en cada nueva noticia. Contrastar contadores con páginas públicas y descartar duplicados por origen y título. Si falta material elegible, ampliar la observación sin cambiar filtros.
- Revisar navegación y resultados en móvil y escritorio. Cargar un vídeo real privado, revisar autoría y permisos desde ambos paneles y comprobar que el borrador queda oculto al público.
- Verificar el siguiente envío social en la cuenta y cotejar su identificador único con el artículo. Vigilar 24 horas, incluidos los cuatro turnos sociales y la actualización de imágenes. Investigar todo turno sin registro y todo 429 o 5xx.
- Detener el avance ante pérdida de servicio, ciclo sin cierre pasado su plazo, fallo social, denegación inesperada o duplicado. Aplicar la reversión anterior si hay regresión. Ante exposición de contenido privado, cerrar el acceso afectado de inmediato y mantener las protecciones durante la reversión.
