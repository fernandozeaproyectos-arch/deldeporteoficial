import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { CATEGORIES } from "@/lib/categories";

const BASE_URL = "https://deldeporte.com";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { data: articles } = await supabaseAdmin
          .from("articles")
          .select("slug, published_at, category")
          .eq("status", "published")
          .order("published_at", { ascending: false })
          .limit(1000);

        // Secciones multimedia: sólo se listan cuando tienen contenido real.
        const mediaRoutes: Array<[string, "podcast" | "galeria" | "video"]> = [
          ["/podcasts", "podcast"],
          ["/galerias", "galeria"],
          ["/videos", "video"],
        ];
        const mediaAvailable = await Promise.all(
          mediaRoutes.map(async ([path, type]) => {
            const { count } = await supabaseAdmin
              .from("articles")
              .select("id", { count: "exact", head: true })
              .eq("status", "published")
              .eq("article_type", type as never);
            return [path, (count ?? 0) > 0] as const;
          }),
        );
        const activeMedia = new Set(
          mediaAvailable.filter(([, has]) => has).map(([path]) => path),
        );

        const urls: string[] = [];
        const push = (loc: string, lastmod?: string, changefreq = "daily", priority = "0.6") => {
          urls.push(
            `  <url>\n    <loc>${BASE_URL}${loc}</loc>\n` +
              (lastmod ? `    <lastmod>${lastmod}</lastmod>\n` : "") +
              `    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`,
          );
        };

        const latestOverall = articles?.[0]?.published_at as string | undefined;
        const latestByCategory = new Map<string, string>();
        for (const a of articles ?? []) {
          if (a.category && !latestByCategory.has(a.category)) {
            latestByCategory.set(a.category, a.published_at);
          }
        }

        push("/", latestOverall, "hourly", "1.0");
        for (const p of [
          "/quienes-somos",
          "/contacto",
          "/autor/steven-cudriz",
          "/politica-editorial",
          "/politica-de-verificacion",
          "/politica-de-correcciones",
          "/politica-ia",
          "/politica-de-privacidad",
          "/terminos-de-servicio",
        ]) {
          push(p, undefined, "monthly", "0.4");
        }
        for (const p of ["/en-vivo", "/resultados", "/calendario", "/galerias", "/videos", "/podcasts"]) {
          if (["/galerias", "/videos", "/podcasts"].includes(p) && !activeMedia.has(p)) continue;
          push(p, latestOverall, "hourly", "0.85");
        }
        for (const c of CATEGORIES) {
          push(`/categoria/${c.slug}`, latestByCategory.get(c.slug), "hourly", "0.9");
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
