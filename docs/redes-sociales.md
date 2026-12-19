# Redes sociales de DelDeporte (Instagram y TikTok)

Panel: **/admin/redes** (menú «Redes sociales»). Administración y edición pueden publicar y ver estadísticas; solo administración conecta o desconecta cuentas.

## Qué hace

| Pestaña | Contenido |
|---|---|
| Publicar | Sube vídeos (MP4/MOV) o fotos (JPEG/WEBP), o elige archivos de corresponsales. Escribe el texto, elige formatos y publica ahora o programa. |
| Cola | Estado de cada envío (programada, subiendo, procesando, publicada, fallida), enlace a la publicación, cancelar y reintentar. |
| Estadísticas | Instagram: seguidores, publicaciones, cupo diario de la API, totales de 28 días (visualizaciones, alcance, interacciones, me gusta, comentarios, compartidos, guardados), alcance y seguidores por día, y métricas de cada publicación e historia activa. TikTok: seguidores, me gusta, vídeos y métricas de los últimos 20 vídeos. |
| Cuentas | Conectar, reconectar o desconectar cada red, y la dirección de retorno que se registra en cada app. |

Formatos: Instagram admite reel, historia (foto o vídeo), foto en el feed y carrusel (2 a 10 fotos y vídeos). TikTok admite vídeo y fotos (1 a 35), con publicación directa o envío a borradores.

## 1. Base de datos

Aplicar la migración `supabase/migrations/20261218000100_social_hub.sql`, que crea:
- `social_accounts`, `social_oauth_states`, `social_posts` y `social_media_stats`, accesibles solo desde el servidor.
- El bucket privado `social-media`, de hasta 2 GB por archivo.

## 2. Datos de las apps

Lo más sencillo: en /admin/redes → Cuentas, pulsa **Añadir** en cada red y escribe el identificador y la clave secreta de la app. Solo administración puede hacerlo. Se guardan en `app_secrets`, que solo lee el servidor, y la clave secreta no vuelve a mostrarse. También pueden ponerse como secretos del proyecto (Lovable → Cloud → Secrets); los del panel tienen prioridad.

### Secretos del proyecto (opcional)

| Secreto | De dónde sale |
|---|---|
| `INSTAGRAM_APP_ID` | Meta for Developers → tu app → Instagram → Configuración de la API con inicio de sesión de Instagram → «ID de la app de Instagram» |
| `INSTAGRAM_APP_SECRET` | En la misma pantalla, «Clave secreta de la app de Instagram» |
| `TIKTOK_CLIENT_KEY` | TikTok for Developers → tu app → Client key |
| `TIKTOK_CLIENT_SECRET` | En la misma pantalla, Client secret |
| `SITE_URL` (opcional) | El dominio público de la web, por ejemplo `https://deldeporte.com`, que es el valor por defecto |
| `SOCIAL_MEDIA_SIGNING_KEY` (opcional) | Una clave larga y aleatoria para firmar los enlaces de archivos. Sin ella se deriva una de la clave de servicio. |

No pegues estos valores en chats ni en el código.

## 3. App de Meta (Instagram)

1. La cuenta de Instagram tiene que ser **profesional** (Empresa o Creador).
2. En la app de Meta, añade el producto **Instagram → API con inicio de sesión de Instagram**.
3. En «Configurar el inicio de sesión de la empresa», registra la dirección de retorno que muestra la pestaña Cuentas: `https://<tu dominio>/api/social/instagram-callback`.
4. Permisos: `instagram_business_basic`, `instagram_business_content_publish`, `instagram_business_manage_insights` e `instagram_business_manage_comments`.
5. Mientras la app no supere la revisión de Meta, la cuenta que se conecta tiene que estar añadida como **probador de Instagram** en la app y aceptar la invitación desde Instagram (Configuración → Apps y sitios web).
6. En /admin/redes → Cuentas, pulsa **Conectar Instagram**.

El token dura 60 días. El proceso programado lo renueva cuando le quedan menos de 15. También lo copia en `app_secrets.ig_access_token`, que es el que usa la publicación automática de noticias.

## 4. App de TikTok

1. Crea la app en TikTok for Developers y añade **Login Kit**, **Content Posting API** (con «Direct Post» activado) y los permisos `user.info.basic`, `user.info.profile`, `user.info.stats`, `video.list`, `video.publish` y `video.upload`.
2. En Login Kit, registra la dirección de retorno: `https://<tu dominio>/api/social/tiktok-callback`.
3. **Verifica el dominio o prefijo de URL** `https://deldeporte.com/api/public/social-file/` en la consola de TikTok (URL properties). Hace falta para publicar fotos, porque TikTok las descarga desde vuestro dominio. Los vídeos se suben por fragmentos y no lo necesitan.
4. Hasta que TikTok **audite** la app, todo lo publicado directamente sale como **privado («Solo yo»)**, y hay límites de cuentas y publicaciones al día. El panel ya sigue sus pautas de interfaz para la auditoría:
   - Muestra la cuenta que publica.
   - La privacidad no tiene valor por defecto.
   - Comentarios, dúo y stitch empiezan desactivados y se bloquean si la cuenta los tiene desactivados.
   - Hay divulgación de contenido comercial («Tu marca» o «Contenido de marca»), con su etiqueta, y el contenido de marca no puede ser «Solo yo».
   - Muestra el aviso de consentimiento de música y política de contenido de marca.
   - Comprueba la duración máxima de vídeo de la cuenta.
5. En /admin/redes → Cuentas, pulsa **Conectar TikTok**. El token dura 24 horas y se renueva solo. La renovación dura un año: después hay que reconectar, y el panel muestra la fecha.

## 5. Proceso programado (cada minuto)

El panel empuja la cola mientras está abierto. Para las publicaciones programadas y los vídeos grandes, hay que programar el hook en Supabase (SQL Editor). Cambia la URL por la del sitio publicado:

```sql
insert into public.app_secrets(key,value)
values('social_publish_cron_token', encode(extensions.gen_random_bytes(32),'hex'))
on conflict (key) do nothing;

select cron.schedule(
  'social-publish',
  '* * * * *',
  $$ select net.http_post(
       url := 'https://deldeporte.com/api/public/hooks/social-publish',
       headers := jsonb_build_object('Authorization',
         'Bearer ' || (select value from public.app_secrets where key = 'social_publish_cron_token')),
       timeout_milliseconds := 55000
     ); $$
);
```

## Cómo funciona por dentro

- `src/lib/social/core.ts` contiene las reglas puras: validación, cuerpos de las APIs y métricas. Las pruebas están en `tests/social.test.ts`.
- `src/lib/social/publisher.server.ts` avanza la cola por pasos cortos, para respetar los límites de Cloudflare Workers. Cada fila se reserva 90 s (`locked_until`), así que el cron y el panel no trabajan la misma fila a la vez. Si la red ya aceptó un envío, solo se reintenta el paso, nunca se crea otra publicación. Las pruebas están en `tests/social-publisher.test.ts`.
- **Instagram:** Meta descarga los archivos con un enlace firmado de Storage de 6 horas. Un contenedor tiene 23 horas para terminar de procesarse.
- **TikTok:** los vídeos se suben con FILE_UPLOAD en fragmentos de 10 MB, 6 fragmentos por paso, y el avance se guarda tras cada fragmento. Las fotos se envían con PULL_FROM_URL a través de `/api/public/social-file/<token>`, un token firmado (HMAC) que caduca.
- Las estadísticas de cada publicación se guardan 10 minutos en `social_media_stats`.

## Pendiente o fuera de alcance

- Las estadísticas de las cuentas propias de cada corresponsal (por ejemplo, el Instagram y el TikTok de EL KELBYS) necesitan que cada uno conecte su cuenta. Este panel es solo para las cuentas de DelDeporte.
- Responder comentarios desde el panel: el permiso ya se pide, pero la pantalla no está hecha.
- Instagram por API no publica stickers, encuestas ni enlaces en historias.
- Los datos de API de Meta y TikTok de este módulo se tomaron de una implementación de código abierto en producción (Postiz). Desde aquí no se pudieron consultar las webs de desarrolladores, así que conviene **probar cada formato con la cuenta real** antes de usarlo a diario.

## Vídeos de corresponsales

- Al publicar, elige el corresponsal en "Corresponsal del vídeo". Si el archivo viene de su redacción, se asigna solo.
- Para un vídeo ya publicado, cambia el desplegable de su fila en la pestaña Cola.
- El corresponsal lo ve en `/mis-estadisticas` (sección "Tus vídeos en Instagram y TikTok"); un admin ve el de cualquier corresponsal con el desplegable de arriba.
- El cron `social-publish` toma una lectura cada 15 minutos de los vídeos asignados de los últimos 30 días (tabla `social_metric_snapshots`). Migración: `20261220000100_social_bureau_stats.sql`.
