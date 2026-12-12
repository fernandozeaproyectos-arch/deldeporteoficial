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
