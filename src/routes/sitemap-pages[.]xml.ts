import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { CATEGORIES } from "@/lib/categories";

const BASE_URL = "https://deldeporte.com";

export const Route = createFileRoute("/sitemap-pages.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { data: latest } = await supabaseAdmin
          .from("articles")
          .select("published_at, category")
          .eq("status", "published")
          .order("published_at", { ascending: false })
          .limit(500);

        const latestOverall = latest?.[0]?.published_at as string | undefined;
        const latestByCategory = new Map<string, string>();
        for (const a of latest ?? []) {
          if (a.category && !latestByCategory.has(a.category)) {
            latestByCategory.set(a.category, a.published_at);
          }
        }

        const urls: string[] = [];
        const push = (loc: string, lastmod?: string, changefreq = "daily", priority = "0.6") => {
          urls.push(
            `  <url>\n    <loc>${BASE_URL}${loc}</loc>\n` +
              (lastmod ? `    <lastmod>${lastmod}</lastmod>\n` : "") +
              `    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`,
          );
        };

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
        for (const p of ["/en-vivo", "/resultados", "/calendario"]) {
          push(p, latestOverall, "hourly", "0.85");
        }
        for (const c of CATEGORIES) {
          push(`/categoria/${c.slug}`, latestByCategory.get(c.slug), "hourly", "0.9");
        }

        const xml =
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          urls.join("\n") +
          `\n</urlset>`;

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
