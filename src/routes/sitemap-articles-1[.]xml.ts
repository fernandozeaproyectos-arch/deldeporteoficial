import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { articlesSitemapResponse } from "@/lib/sitemap-articles.server";

export const Route = createFileRoute("/sitemap-articles-1.xml")({
  server: { handlers: { GET: () => articlesSitemapResponse(1) } },
});
