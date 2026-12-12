# Operación de Corresponsales

Versión de aplicación `8f06ff8` sobre `work`. Confirmar el SHA sincronizado en Lovable antes de publicar. El estado real se comprueba en el dominio y en Cloud. La presencia de este documento no acredita el despliegue.

## Incorporar a EL KELBYS

1. Entrar en https://deldeporte.com/admin/corresponsales como administrador. Comprobar el perfil el-kelbys, la ciudad Madrid y el proyecto desde-madrid-con-el-kelbys. Completar solo datos verificados y fotografías autorizadas.
2. En Invitaciones, elegir el perfil, introducir el correo acordado y pulsar Crear enlace. Copiar el enlace completo y enviarlo en privado. Caduca en siete días. Anular si se comparte por error.
3. El corresponsal se registra en https://deldeporte.com/auth con el mismo correo, lo confirma e inicia sesión sin otros roles. Después abre el enlace original y pulsa Aceptar invitación con mi cuenta. Accede por https://deldeporte.com/mi-redaccion.
4. Elegir Publicación rápida, Vídeo, la firma y proyecto. Adjuntar MP4 o MOV H.264, comprobar la portada, completar título, descripción y categoría. Guardar o enviar a revisión. Para reanudar elegir el mismo archivo en el mismo navegador y cuenta. Mantener el original fuera de Storage.
5. Editor o administrador comprueba firma, autorización de imagen, sonido, portada y reproducción. Aprobar y publicar o devolver con comentarios. Confirmar el resultado sin sesión en /corresponsales/el-kelbys y /proyectos/desde-madrid-con-el-kelbys. No publicar pruebas.

## Comprobación en Cloud

En Database → SQL editor ejecutar por separado las consultas de lectura. Revisar dos ciclos sucesivos de media hora, el siguiente turno social (02, 13, 18 y 23 UTC), imágenes a las 04.30 UTC y de nuevo tras 24 horas.

```sql
select started_at,finished_at,outcome,published,error is not null as con_error
from public.news_run_log order by started_at desc limit 50;

select published_at,slug,category,image_status,image_url is not null as imagen
from public.articles where status='published' and author='Redacción DelDeporte'
order by published_at desc limit 30;

select i.posted_at,i.status,a.slug,i.ig_media_id is not null as id_meta,
i.image_url is not null as portada,length(i.caption) as caracteres,
i.error ilike '%expir%' as caducado
from public.ig_posts i left join public.articles a on a.id=i.article_id
order by i.posted_at desc limit 12;

select jobid,schedule,active from cron.job where jobid in (3,10,11)
or jobname='deldeporte-ig-renew';
select updated_at,expires_at from public.app_secrets where key='ig_access_token';
```

Comprobar página y foto de cada noticia y cotejar el medio con @deldeporte.oficial. Una tarea SQL correcta solo confirma el envío de la solicitud. Si no hubo candidato revisar los registros sin forzar una publicación. La primera rotación requiere un token válido de más de 24 horas. Nunca copiar credenciales a los registros. Comprobar que la caducidad avanza tras renovar.

## Recuperación

- Código de referencia en backup/pre-corresponsales-e9f119c. Copias diarias en Lovable → Cloud → Database → Manage → Backups. Confirmar la fecha antes de intervenir. Una copia de base de datos no garantiza recuperar los archivos de Storage.
- Si aparecen 401, duplicados, pérdida de servicio, exposición de borradores o ciclos interrumpidos, aislar la operación afectada. Preservar las tablas, las políticas privadas, los medios, las firmas y los identificadores de Meta. Mantener los encabezados de autorización del programador.
- Revertir en work mediante un commit correctivo compatible con los permisos actuales. Evitar publicar directamente código histórico con endpoints desprotegidos. Si hay que recuperar datos, ensayar primero en una copia aislada y conciliar altas posteriores. No reproducir migraciones antiguas ni iniciar ciclos duplicados.
- Comprobar navegación, eventos deportivos, reproducción por rangos, denegación de archivos privados y estados de cola antes de reanudar. Consultar también docs/corresponsales.md.

## Corte del 12 de diciembre de 2026

El código 8f06ff8 y las siete migraciones se sincronizaron en work hasta a5e1e8486ab0e05a8b5a4cf786212ba15273790c. Las migraciones en Cloud corresponden a Drizzle 0011–0017. Los dos buckets se crearon por Storage. No repetir los archivos de Supabase. La referencia de recuperación de base de datos mostrada en Backups fue 12 dic 2026 10:09:57 UTC. Preferir la copia comprobada más reciente. No restaurar a ciegas sobre contenidos nuevos.

La versión anterior lee todas las columnas de noticias. Por eso se aplazó la restricción de columnas hasta verificar que /corresponsales ya responde y que la portada nueva muestra noticias. Antes de entregar accesos, comprobar con has_table_privilege si sigue la lectura de tabla completa. Si sigue, aplicar mediante una migración registrada Drizzle, en una sola transacción, las sentencias DIFERIDO de 0012 y 0014 en orden. Es imprescindible repetir también el GRANT INSERT,UPDATE,DELETE ON public.articles TO authenticated de 0012 después del REVOKE ALL para que no se pierda la escritura protegida por RLS. Conservar la lectura de image_status de 0014. Recargar PostgREST y comprobar que anon puede leer title, pero no author_id ni borradores. Verificar también permisos editoriales y carga privada antes de enviar invitaciones.

Los jobs 3 y 11 envían ahora la autenticación del servidor sin cambiar destinos ni frecuencias. El job semanal deldeporte-ig-renew comprueba los miércoles a las 06.17 UTC si se necesita rotación. Si no existe una fila de rotación, se usa el secreto de entorno de la versión desplegada. No confundir un cambio de Secrets en la vista previa con su activación en producción.
