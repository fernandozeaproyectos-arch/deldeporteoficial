import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const BASE_URL = "https://deldeporte.com";

function esc(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export const Route = createFileRoute("/news-sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        // Google News sitemap: only articles published in the last 48h.
        const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
        const { data } = await supabaseAdmin
          .from("articles")
          .select("slug, title, published_at, category, image_url")
          .eq("status", "published")
          .eq("is_archive_recovery", false)
          .gte("published_at", cutoff)
          .order("published_at", { ascending: false })
          .limit(1000);

        const items = (data ?? [])
          .map((a) => {
            const loc = `${BASE_URL}/noticia/${a.slug}`;
            return `  <url>
    <loc>${loc}</loc>
    <news:news>
      <news:publication>
        <news:name>DelDeporte.com</news:name>
        <news:language>es</news:language>
      </news:publication>
      <news:publication_date>${new Date(a.published_at).toISOString()}</news:publication_date>
      <news:title>${esc(a.title)}</news:title>
      <news:keywords>${esc(a.category.replace(/-/g, " "))}</news:keywords>
    </news:news>${
      a.image_url
        ? `\n    <image:image><image:loc>${esc(a.image_url)}</image:loc><image:title>${esc(a.title)}</image:title></image:image>`
        : ""
    }
  </url>`;
          })
          .join("\n");

        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${items}
</urlset>`;

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=300",
          },
        });
      },
    },
  },
});