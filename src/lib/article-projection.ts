import { sanitizeArticleImageUrl } from "./news-images.server";
import { cleanEditorialField } from "./content-quality";

/** Columnas autorizadas para lectores públicos; nunca incluye author_id. */
export const PUBLIC_ARTICLE_FIELDS = "id,slug,title,excerpt,content,category,image_url,image_status,author,featured,published_at,updated_at,source,source_url,cover_fit,article_type,gallery_images,video_url,video_provider,podcast_audio_url,podcast_duration,is_live,live_updates,reading_time,is_archive_recovery,archive_event_date,source_published_at,content_modified_at,image_credit,image_caption,seo_title,seo_description,og_image,status,is_original,story_theme";

export const ARTICLE_CARD_FIELDS =
  "id, slug, title, excerpt, category, image_url, image_status, updated_at, author, published_at, article_type, cover_fit, featured, is_archive_recovery, archive_event_date, story_theme";

const RESPONSE_FIELDS = [
  "id", "slug", "title", "excerpt", "content", "category", "image_url", "image_status",
  "author", "featured", "published_at", "updated_at", "source", "source_url", "cover_fit",
  "article_type", "gallery_images", "video_url", "video_provider", "podcast_audio_url",
  "podcast_duration", "is_live", "live_updates", "reading_time", "is_archive_recovery",
  "archive_event_date", "source_published_at", "content_modified_at", "image_credit",
  "image_caption", "seo_title", "seo_description", "og_image", "is_original", "story_theme",
] as const;

export function sanitizeArticleRow<T extends Record<string, unknown>>(row: T): T {
  return {
    ...row,
    title: cleanEditorialField(typeof row.title === "string" ? row.title : ""),
    excerpt: cleanEditorialField(typeof row.excerpt === "string" ? row.excerpt : ""),
    image_url: sanitizeArticleImageUrl(typeof row.image_url === "string" ? row.image_url : null),
  } as T;
}

/** Respuesta por lista blanca: campos internos no pueden filtrarse por propagación. */
export function presentPublicArticle(row: Record<string, unknown>) {
  const clean = sanitizeArticleRow(row);
  const article: Record<string, unknown> = {};
  for (const field of RESPONSE_FIELDS) {
    if (clean[field] !== undefined) article[field] = clean[field];
  }
  const slug = typeof clean.slug === "string" ? clean.slug : "";
  article.url = `https://deldeporte.com/noticia/${encodeURIComponent(slug)}`;
  return article;
}
