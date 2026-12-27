import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Lang } from "./i18n/core";
import { indexable, type StoryLang, type StoryVersions } from "./translations";

const db = () => supabaseAdmin as any;
type Source = { title: string | null; excerpt: string | null; content: string | null };

export async function sourceHash(a: Source) {
  const bytes = new TextEncoder().encode([a.title, a.excerpt, a.content].map((x) => x ?? "").join("\u001f"));
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Sólo contenido propio: lo que parte de medios externos no se traduce sin permiso. */
export const OWN = "is_original.eq.true,content_origin.in.(correspondent,newsroom)";
export const isOwn = (a: { is_original?: boolean | null; content_origin?: string | null }) =>
  !!a.is_original || a.content_origin === "correspondent" || a.content_origin === "newsroom";

/** Una traducción publicada por su dirección. Sin tabla o con un fallo, el sitio sigue en español. */
export async function storyId(lang: StoryLang, slug: string): Promise<string | null> {
  const { data } = await db().from("article_translations").select("article_id").eq("lang", lang).eq("slug", slug).eq("status", "published").maybeSingle();
  return data?.article_id ?? null;
}

/** Sustituye los textos por los del idioma pedido, si está publicado, y dice qué versiones existen. */
export async function localize<T extends { id: string; slug: string; title: string; excerpt: string; content: string; image_caption?: string | null }>(article: T, lang: Lang): Promise<T & { versions?: StoryVersions }> {
  const { data, error } = await db().from("article_translations").select("lang,slug,title,excerpt,content,seo_title,seo_description,image_caption").eq("article_id", article.id).eq("status", "published");
  if (error || !data?.length) return article;
  const versions: StoryVersions = { slugs: { es: article.slug }, indexable: ["es"], shown: "es" };
  for (const t of data) {
    versions.slugs[t.lang as Lang] = t.slug;
    if (indexable(t.content)) versions.indexable.push(t.lang);
  }
  const t = data.find((x: any) => x.lang === lang);
  if (!t) return { ...article, versions };
  return {
    ...article, versions: { ...versions, shown: lang },
    title: t.title, excerpt: t.excerpt, content: t.content, seo_title: t.seo_title, seo_description: t.seo_description,
    image_caption: article.image_caption ? t.image_caption ?? null : article.image_caption,
  };
}

export type StoryTitles = Record<string, { slug: string; title: string; excerpt: string }>;
const kept = new Map<StoryLang, { at: number; value: Promise<StoryTitles> }>();
/** Titulares publicados de un idioma. Una consulta por minuto para todas las visitas. */
export function storyTitles(lang: StoryLang): Promise<StoryTitles> {
  const hit = kept.get(lang);
  if (hit && Date.now() - hit.at < 60_000) return hit.value;
  const value = (async () => {
    const { data, error } = await db().from("article_translations").select("article_id,slug,title,excerpt").eq("lang", lang).eq("status", "published").order("published_at", { ascending: false }).limit(300);
    return error ? {} : Object.fromEntries((data ?? []).map((t: any) => [t.article_id, { slug: t.slug, title: t.title, excerpt: t.excerpt }]));
  })().catch(() => ({}));
  kept.set(lang, { at: Date.now(), value });
  return value;
}

/** Notas para los mapas del sitio: traducidas, con texto suficiente y con el original publicado. */
export async function translatedEntries(lang: StoryLang) {
  const { data, error } = await db().from("article_translations")
    .select("article_id,lang,slug,content,updated_at,articles!inner(slug,status,published_at)")
    .eq("status", "published").eq("articles.status", "published").lte("articles.published_at", new Date().toISOString()).limit(2000);
  if (error) return [];
  const good = (data as any[]).filter((t) => indexable(t.content));
  return good.filter((t) => t.lang === lang).map((t) => ({
    slug: t.slug as string, lastmod: String(t.updated_at).slice(0, 10),
    slugs: { es: t.articles.slug, ...Object.fromEntries(good.filter((x) => x.article_id === t.article_id).map((x) => [x.lang, x.slug])) } as Partial<Record<Lang, string>>,
  }));
}
