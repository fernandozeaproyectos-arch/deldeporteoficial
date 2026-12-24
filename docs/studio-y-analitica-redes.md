# Social Media Studio y Social Media Analytics

## Studio (`/studio`)

Carga masiva y programación automática de vídeos en el Instagram (reel) y el TikTok de DelDeporte.

- **Quién lo usa:** administración y edición gestionan todo. Un corresponsal con perfil vinculado a su cuenta (`bureaus.account`) sube y programa **solo sus vídeos**, que quedan asignados a su perfil; no ve programaciones de otros ni puede «publicar ya».
- **Cómo programa:** fecha inicial, vídeos por día, horarios y zona horaria. 30 vídeos a 1 por día = 30 días seguidos. Se puede **añadir al final** de una programación o **insertar desde una fecha**: los vídeos ya programados desde ese día se desplazan hueco a hueco.
- **Subidas:** arrastrar y soltar decenas de archivos; subida reanudable (TUS) con barra de progreso por vídeo al bucket privado `social-media`.
- **Duplicados:** huella SHA-256 de cada archivo; avisa si ya está en la cola.
- **Calendario y cola:** lista y vista mensual, reordenar (mismas fechas, otro orden), pausar y reanudar el lote, publicar al momento (prioritaria, solo administración), cancelar, añadir hashtags en bloque, estado y errores por red, enlaces a lo publicado.
- **Publicación:** la misma cola `social_posts` y el mismo proceso de cada minuto (`/api/public/hooks/social-publish`). Reintentos automáticos antes de que la red acepte el vídeo; una vez aceptado nunca se vuelve a crear.
- **Textos con IA:** no activos. El repositorio no tiene ningún servicio de IA y conectar uno supone un coste que requiere autorización.

## Analytics (`/estadisticas-redes`)

- **Quién lo ve:** administración ve todo (consolidado o por corresponsal). Un corresponsal solo ve **su** contenido: el servidor resuelve su perfil por la cuenta con la que entra e ignora cualquier otro parámetro. No ve el total interno de la cuenta.
- **Métricas:** reproducciones, alcance, me gusta, comentarios, compartidos, guardados, interacción, tiempo medio y total visto (reels), ganancia de 7 días, seguidores y datos demográficos de Instagram (si la cuenta tiene 100 o más seguidores). Lo que una red no ofrece se marca como no disponible.
- **Antes y después:** administración fija la fecha base de cada corresponsal (y, si los conoce, los seguidores de ese día). Compara vídeos publicados antes y después, y seguidores de la cuenta.
- **Parte atribuible:** reproducciones de sus vídeos sobre las de todos los vídeos de DelDeporte del mismo periodo.
- **Histórico:** lecturas cada 15 minutos de las publicaciones de los últimos 30 días y una lectura diaria de seguidores. La serie empieza el día en que se empieza a medir: no hay datos anteriores.
- **Proyecciones:** regresión lineal sobre los últimos 30 días (mínimo 7), siempre rotulada como estimación.
- **Vincular publicaciones existentes:** lo subido a mano en las apps se puede vincular a un corresponsal para medirlo, sin volver a publicarlo. Solo se aceptan publicaciones que existen en la cuenta conectada.
- **Informes:** PDF (resumen, antes y después, estimación y los 40 mejores vídeos) y CSV de todos los vídeos.

## Migración

`supabase/migrations/20261224000100_social_studio_analytics.sql`: solo añade tablas y columnas; incluye al final el bloque para deshacerla.
