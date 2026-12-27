import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

export const Route = createFileRoute("/sitemap-pt-br.xml")({
  server: { handlers: { GET: async () => (await import("@/lib/sitemap-lang.server")).languageSitemap("pt") } },
});
