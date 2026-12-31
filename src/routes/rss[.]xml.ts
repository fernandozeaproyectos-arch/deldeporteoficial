import { publicAuthor } from "@/lib/editorial-access";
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

export const Route = createFileRoute("/rss.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { data } = await supabaseAdmin
          .from("articles")
          .select("slug, title, excerpt, image_url, published_at, content_modified_at, category, author, is_original")
          .eq("status", "published").lte("published_at",new Date().toISOString())
          .eq("is_archive_recovery", false)
          .order("published_at", { ascending: false })
          .limit(50);

        const items = (data ?? [])
          .map(
            (a) => `    <item>
      <title>${esc(a.title)}</title>
      <link>${BASE_URL}/noticia/${a.slug}</link>
      <guid isPermaLink="true">${BASE_URL}/noticia/${a.slug}</guid>
      <pubDate>${new Date(a.published_at).toUTCString()}</pubDate>
      <description>${esc(a.excerpt ?? "")}</description>
      <atom:updated>${new Date((a as any).content_modified_at ?? a.published_at).toISOString()}</atom:updated>
      <category>${esc(a.category)}</category>
      <dc:creator>${esc(publicAuthor(a.author, a.is_original))}</dc:creator>
      <author>redaccion@deldeporte.com (${esc(publicAuthor(a.author, a.is_original))})</author>${
        a.image_url
          ? `\n      <enclosure url="${esc(a.image_url)}" length="0" type="image/jpeg" />\n      <media:content url="${esc(a.image_url)}" medium="image" />`
          : ""
      }
    </item>`,
          )
          .join("\n");

        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>DelDeporte.com</title>
    <link>${BASE_URL}</link>
    <atom:link href="${BASE_URL}/rss.xml" rel="self" type="application/rss+xml" />
    <description>Noticias deportivas: fútbol, Fórmula 1, NBA, tenis, NFL y MotoGP.</description>
    <language>es</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>`;
        return new Response(xml, {
          headers: {
            "Content-Type": "application/rss+xml; charset=utf-8",
            "Cache-Control": "public, max-age=600",
          },
        });
      },
    },
  },
});
