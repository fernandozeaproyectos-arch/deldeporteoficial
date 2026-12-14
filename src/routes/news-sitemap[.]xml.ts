import { publicImage, xml as esc } from "@/lib/editorial-seo";
import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const BASE_URL = "https://deldeporte.com";

export const Route = createFileRoute("/news-sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        // Google News sitemap: only articles published in the last 48h.
        const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
        const { data, error } = await supabaseAdmin
          .from("articles")
          .select("slug, title, published_at, category, image_url")
          .eq("status", "published")
          .lte("published_at", new Date().toISOString())
          .eq("is_archive_recovery", false)
          .gte("published_at", cutoff)
          .order("published_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(1000);

        if (error) return new Response(null, { status: 503 });
        const items = (data ?? [])
          .map((a) => {
            const loc = `${BASE_URL}/noticia/${encodeURIComponent(a.slug)}`;
            return `  <url>
    <loc>${loc}</loc>
    <news:news>
      <news:publication>
        <news:name>DelDeporte.com</news:name>
        <news:language>es</news:language>
      </news:publication>
      <news:publication_date>${new Date(a.published_at).toISOString()}</news:publication_date>
      <news:title>${esc(a.title)}</news:title>
    </news:news>${
      publicImage(a.image_url)
        ? `\n    <image:image><image:loc>${esc(publicImage(a.image_url)!)}</image:loc></image:image>`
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
            "Cache-Control": "public, max-age=60",
          },
        });
      },
    },
  },
});
