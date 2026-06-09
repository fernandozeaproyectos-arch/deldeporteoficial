import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { CATEGORIES } from "@/lib/categories";

const BASE_URL = "https://deldeporte.lovable.app";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { data: articles } = await supabaseAdmin
          .from("articles")
          .select("slug, published_at")
          .neq("category", "champions" as any)
          .order("published_at", { ascending: false })
          .limit(1000);

        const urls: string[] = [];
        const push = (loc: string, lastmod?: string, changefreq = "daily", priority = "0.6") => {
          urls.push(
            `  <url>\n    <loc>${BASE_URL}${loc}</loc>\n` +
              (lastmod ? `    <lastmod>${lastmod}</lastmod>\n` : "") +
              `    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`,
          );
        };

        push("/", new Date().toISOString(), "hourly", "1.0");
        for (const c of CATEGORIES) {
          push(`/categoria/${c.slug}`, new Date().toISOString(), "hourly", "0.9");
        }
        for (const a of articles ?? []) {
          push(`/noticia/${a.slug}`, a.published_at, "daily", "0.8");
        }

        const xml =
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" ` +
          `xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n` +
          urls.join("\n") +
          `\n</urlset>`;

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=600",
          },
        });
      },
    },
  },
});
