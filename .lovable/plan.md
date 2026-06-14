# Plan: Fases 3 y 4 — Tipos editoriales + Panel CMS

Implementación dividida en dos fases consecutivas. Por tamaño, propongo ejecutarlas en este orden y confirmar tras la Fase 3 antes de iniciar la 4.

---

## FASE 3 — Tipos de contenido editorial

### 3.1 Base de datos (migración)
- Nuevo enum `article_type`: `breaking | live | cronica | entrevista | reportaje | opinion | resultado | galeria | video | podcast | columna`.
- Añadir a `articles`:
  - `article_type article_type NOT NULL DEFAULT 'breaking'`
  - `gallery_images jsonb` (array de `{url, caption, credit}`)
  - `video_url text`, `video_provider text` (youtube/vimeo/mp4)
  - `podcast_audio_url text`, `podcast_duration int`
  - `is_live boolean DEFAULT false`, `live_updates jsonb` (timeline para LiveBlog)
  - `reading_time int` (calculado en server)

### 3.2 UI: badges visuales por tipo
- Componente `<ArticleTypeBadge type=... />` con color/ícono por tipo (rojo BREAKING, verde EN VIVO, etc.).
- Integrarlo en `NewsCard`, hero del home, página `noticia.$slug`.

### 3.3 Nuevas rutas públicas
- `/en-vivo` — lista de artículos con `is_live=true` o `article_type='live'`, con auto-refresh.
- `/resultados` — usa `LiveScores` + histórico de marcadores finalizados desde `match_state`.
- `/calendario` — próximos partidos del Mundial (datos hardcoded + API existente).
- `/galerias` — listado de `article_type='galeria'`.
- `/videos` — listado de `article_type='video'`.
- `/podcasts` — listado de `article_type='podcast'`.

### 3.4 Componentes especializados (renderizados en `noticia.$slug`)
- `GalleryLightbox` para `galeria`.
- `VideoEmbed` con JSON-LD `VideoObject` para `video`.
- `PodcastPlayer` con JSON-LD `PodcastEpisode` para `podcast`.
- `LiveTimeline` para `live` con JSON-LD `LiveBlogPosting` y `liveBlogUpdate[]`.

### 3.5 Navegación
- Añadir a `SiteHeader`: En vivo · Resultados · Calendario · Galerías · Videos · Podcasts.

---

## FASE 4 — Panel CMS / Admin

### 4.1 Sistema de roles (migración separada)
- Enum `app_role`: `admin | editor | redactor | fotografo`.
- Tabla `user_roles (user_id, role)` + función `has_role()` SECURITY DEFINER.
- Tabla `profiles (id, display_name, bio, avatar_url, twitter, position)` para autores.

### 4.2 Workflow editorial
- Añadir a `articles`:
  - `status text` enum-like: `draft | review | scheduled | published | archived`
  - `scheduled_at timestamptz`
  - `author_id uuid references auth.users`
  - `editor_id uuid` (quien aprobó)
  - `seo_title text`, `seo_description text`, `og_image text`
- RLS actualizada: público solo ve `status='published' AND published_at <= now()`.
- Cron job (pg_cron) cada minuto: promueve `scheduled` → `published` cuando `scheduled_at <= now()`.

### 4.3 Auth
- `/auth` (login email/password + Google).
- `_authenticated/` layout (gestionado por integración Supabase).
- `_authenticated/admin/route.tsx` con chequeo de rol (`admin|editor|redactor`).

### 4.4 Rutas admin (`/admin/*`)
- `/admin` — dashboard (contadores: borradores, en revisión, programados, publicados hoy).
- `/admin/articulos` — tabla con filtros por estado/categoría/tipo.
- `/admin/articulos/nuevo` — editor con:
  - Editor rico (Tiptap) para `content`.
  - Campos: título, slug (auto), extracto, categoría, tipo, autor, imagen portada, fit, galería, video, podcast, SEO (título/desc/OG), `scheduled_at`.
  - Botones: Guardar borrador · Enviar a revisión · Programar · Publicar (según rol).
- `/admin/articulos/$id/editar` — mismo editor.
- `/admin/autores` — gestión de perfiles (solo admin).
- `/admin/usuarios` — gestión de roles (solo admin).

### 4.5 Server functions
- `createArticle`, `updateArticle`, `deleteArticle`, `publishArticle`, `submitForReview`, `approveArticle` — todas con `requireSupabaseAuth` + verificación de rol.

### 4.6 Slots publicitarios (preparación, no activos)
- Componente `<AdSlot id="home-top" />`, `<AdSlot id="article-mid" />` con `data-ad-slot` listo para Google Ad Manager / AdSense más tarde.

---

## Detalles técnicos

- **Tiptap** para el editor rico (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-image`, `@tiptap/extension-link`).
- **Storage**: bucket nuevo `articles` (público) para imágenes/audio subidos desde el admin.
- **Slug automático** con `slugify` + verificación de unicidad.
- **Schema.org**: `LiveBlogPosting`, `VideoObject`, `PodcastEpisode`, `ImageGallery` añadidos a `noticia.$slug.tsx` según `article_type`.
- **Lazy loading** del editor (solo se carga en `/admin/*`).

## Orden de ejecución

1. **Fase 3 completa** → confirmas que se ve bien.
2. **Fase 4 completa** → configuramos primer usuario admin y empiezas a publicar desde el panel.

¿Procedo con la Fase 3 directamente, o ajustas algo del plan antes?
