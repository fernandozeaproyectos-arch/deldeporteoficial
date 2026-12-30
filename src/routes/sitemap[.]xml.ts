import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { archivePath } from "@/lib/editorial-seo";
import { publicSetLastmod } from "@/lib/sitemap-lastmod.server";
import { QUALITY_ARTICLE_FILTER } from "@/lib/sitemap-articles.server";

const BASE_URL = "https://deldeporte.com";
const PAGE_SIZE = 1000;

/** Índice de sitemaps: páginas fijas + artículos paginados + Google News. */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { count, error } = await supabaseAdmin
          .from("articles")
          .select("id", { count: "exact", head: true })
          .eq("status", "published")
          .lte("published_at", new Date().toISOString())
          .or(QUALITY_ARTICLE_FILTER);
        if (error || count == null) return new Response(null, { status: 503 });

        // lastmod = última modificación real del conjunto público
        // (alta, actualización o retiro de una noticia).
        const lastmod = await publicSetLastmod();

        const pages = Math.min(49997, Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE)));
        const entries = [
          `${BASE_URL}/sitemap-pages.xml`,
          `${BASE_URL}/sitemap-en.xml`,
          `${BASE_URL}/sitemap-pt-br.xml`,
          `${BASE_URL}/video-sitemap.xml`,
          ...Array.from({ length: pages }, (_, i) => BASE_URL + archivePath(i + 1)),
          `${BASE_URL}/news-sitemap.xml`,
        ];

        const xml =
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          entries
            .map(
              (loc) =>
                `  <sitemap>\n    <loc>${loc}</loc>\n    ${loc.includes("articles-") || loc.includes("archivo-sitemap/") ? "<lastmod>" + lastmod + "</lastmod>" : ""}\n  </sitemap>`,
            )
            .join("\n") +
          `\n</sitemapindex>`;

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
