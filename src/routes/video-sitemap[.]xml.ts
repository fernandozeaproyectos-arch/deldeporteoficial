import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { loadBureau } from "@/lib/bureau.server";
import { videoEntry } from "@/lib/editorial-seo";
export const Route = createFileRoute("/video-sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const data = await loadBureau("public");
        const entries =
          !("demo" in data) || data.demo ? "" : data.stories.map((a) => videoEntry(a)).join("");
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">${entries}</urlset>`,
          {
            headers: {
              "Content-Type": "application/xml; charset=utf-8",
              "Cache-Control": "public, max-age=60",
            },
          },
        );
      },
    },
  },
});
