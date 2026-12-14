import { publicImage, xml as esc } from "@/lib/editorial-seo";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const BASE_URL = "https://deldeporte.com";
export const SITEMAP_PAGE_SIZE = 1000;
/** Número máximo de sitemaps de artículos publicados. */
export const SITEMAP_MAX_PAGES = 49997;

/** Sitemap paginado de artículos publicados (sin borradores ni revisión). */
export async function articlesSitemapResponse(page: number): Promise<Response> {
  const from = (Math.max(1, page) - 1) * SITEMAP_PAGE_SIZE;
  const { data, error } = await supabaseAdmin
    .from("articles")
    .select("slug, published_at, content_modified_at, image_url, title")
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + SITEMAP_PAGE_SIZE - 1);

  if (error) return new Response(null, { status: 503 });
  if (!data?.length && page > 1) return new Response(null, { status: 404 });
  const urls = (data ?? []).map((a) => {
    const img = publicImage(a.image_url)
      ? `\n    <image:image><image:loc>${esc(publicImage(a.image_url)!)}</image:loc></image:image>`
      : "";
    return (
      `  <url>\n    <loc>${BASE_URL}/noticia/${encodeURIComponent(a.slug)}</loc>\n` +
      `    <lastmod>${(a as any).content_modified_at ?? a.published_at}</lastmod>\n` +
      `    <changefreq>daily</changefreq>\n    <priority>0.8</priority>${img}\n  </url>`
    );
  });

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" ` +
    `xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
    urls.join("\n") +
    `\n</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=1800",
    },
  });
}
