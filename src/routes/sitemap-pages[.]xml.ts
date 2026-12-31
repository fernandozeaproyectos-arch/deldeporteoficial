import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { loadBureau } from "@/lib/bureau.server";
import { getTalentSettings } from "@/lib/talent.functions";
import { PUBLIC_CATEGORIES, publicSection } from "@/lib/public-sections";
import { analyticsEntries, regionEntries } from "@/lib/sitemap-pages";
import type { CategorySlug } from "@/lib/categories";

const BASE_URL = "https://deldeporte.com";

export const Route = createFileRoute("/sitemap-pages.xml")({
  server: {
    handlers: {
      GET: async () => {
        const now = new Date().toISOString();
        const [{ data: latest, error }, football] = await Promise.all([supabaseAdmin
          .from("articles")
          .select("published_at, category, article_type")
          .eq("status", "published")
          .order("published_at", { ascending: false })
          .lte("published_at", now)
          .limit(500),
          supabaseAdmin
            .from("articles")
            .select("title, excerpt, source_url, published_at")
            .eq("status", "published")
            .eq("category", "futbol")
            .lte("published_at", now)
            .order("published_at", { ascending: false })
            .limit(1000),
        ]);
        if (error) return new Response(null, { status: 503 });

        const latestOverall = latest?.[0]?.published_at as string | undefined;
        const latestByCategory = new Map<string, string>();
        for (const a of latest ?? []) {
          // Cada nota cuenta para su sección pública (MotoGP → Más deportes).
          const section = a.category && publicSection(a.category as CategorySlug);
          if (section && !latestByCategory.has(section)) {
            latestByCategory.set(section, a.published_at);
          }
        }

        const urls: string[] = [];
        const { isTranslated } = await import("@/lib/i18n/seo");
        const { alternateLinks } = await import("@/lib/sitemap-lang.server");
        const push = (loc: string, lastmod?: string, changefreq = "daily", priority = "0.6") => {
          // Las páginas traducidas declaran sus versiones en inglés y portugués, igual que los
          // mapas de esos idiomas: Google exige que hreflang sea recíproco.
          const alternates = isTranslated(loc) ? `${alternateLinks(loc)}\n` : "";
          urls.push(
            `  <url>\n    <loc>${BASE_URL}${loc}</loc>\n` +
              (lastmod ? `    <lastmod>${lastmod}</lastmod>\n` : "") +
              `    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n` +
              alternates +
              `  </url>`,
          );
        };

        const [directory, config] = await Promise.all([loadBureau("public"), getTalentSettings()]);
        if ("demo" in directory && !directory.demo && directory.people.length) {
          push("/corresponsales");
          for (const p of directory.people) push("/corresponsales/" + encodeURIComponent(p.slug));
          for (const p of directory.projects) push("/proyectos/" + encodeURIComponent(p.slug));
          push("/proyectos/la-promesa-de-kelbys");
        }
        if (config.enabled) push("/talento");
        if(latest?.some(row=>row.article_type==="video"))push("/videos");
        const { feed } = await import("@/lib/radar.server");
        // Same rule as the page: enough videos, next to our own production.
        if ((await feed({ shorts: false, limit: 8 }).catch(() => null))?.items.length === 8 && latest?.some((row) => row.article_type === "video"))
          push("/radar-deportivo", undefined, "daily", "0.6");
        push("/posiciones");
        push("/", latestOverall, "hourly", "1.0");
        push("/noticias", latestOverall, "hourly", "0.8");
        for (const e of analyticsEntries()) push(e.path, e.lastmod, "weekly", "0.8");
        const { profileEntries } = await import("@/lib/profiles/profiles.server");
        for (const e of await profileEntries().catch(() => [])) push(e.path, undefined, "weekly", e.path.startsWith("/jugadores") ? "0.6" : "0.7");
        // Without this query the rest of the map is still valid.
        for (const e of regionEntries(football.data ?? [])) push(e.path, e.lastmod, "daily", "0.7");
        for (const p of [
          "/quienes-somos",
          "/contacto",
          "/autor/steven-cudriz",
          "/estandares-editoriales",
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
        for (const c of PUBLIC_CATEGORIES) {
          push(`/categoria/${c.slug}`, latestByCategory.get(c.slug), "hourly", "0.9");
        }

        const xml =
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
          urls.join("\n") +
          `\n</urlset>`;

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
