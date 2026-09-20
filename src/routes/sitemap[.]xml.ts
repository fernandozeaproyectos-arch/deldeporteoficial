import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const BASE_URL = "https://deldeporte.com";
const PAGE_SIZE = 1000;

/** Índice de sitemaps: páginas fijas + artículos paginados + Google News. */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { count } = await supabaseAdmin
          .from("articles")
          .select("id", { count: "exact", head: true })
          .eq("status", "published");

        const { data: latest } = await supabaseAdmin
          .from("articles")
          .select("published_at")
          .eq("status", "published")
          .order("published_at", { ascending: false })
          .limit(1);
        const lastmod = latest?.[0]?.published_at ?? new Date().toISOString();

        const pages = Math.min(4, Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE)));
        const entries = [
          `${BASE_URL}/sitemap-pages.xml`,
          ...Array.from({ length: pages }, (_, i) => `${BASE_URL}/sitemap-articles-${i + 1}.xml`),
          `${BASE_URL}/news-sitemap.xml`,
        ];

        const xml =
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          entries
            .map((loc) => `  <sitemap>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </sitemap>`)
            .join("\n") +
          `\n</sitemapindex>`;

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=1800",
          },
        });
      },
    },
  },
});
