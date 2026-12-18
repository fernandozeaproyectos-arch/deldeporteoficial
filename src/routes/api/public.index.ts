import { createFileRoute } from "@tanstack/react-router";
import { CATEGORIES } from "@/lib/categories";
import { publicApiJson, publicApiMethodNotAllowed, publicApiOptions } from "@/lib/public-api";

export const Route = createFileRoute("/api/public/")({
  server: {
    handlers: {
      OPTIONS: publicApiOptions,
      POST: publicApiMethodNotAllowed,
      PUT: publicApiMethodNotAllowed,
      PATCH: publicApiMethodNotAllowed,
      DELETE: publicApiMethodNotAllowed,
      GET: async () => publicApiJson({
        name: "DelDeporte API pública",
        version: 1,
        readOnly: true,
        baseUrl: "https://deldeporte.com",
        endpoints: [
          { method: "GET", path: "/api/public/articles", parameters: "category, q, page, limit" },
          { method: "GET", path: "/api/public/articles/{slug}" },
          { method: "GET", path: "/api/public/football/fixtures", parameters: "view=calendar|results|live, league, limit" },
          { method: "GET", path: "/api/public/football/standings", parameters: "league" },
          { method: "GET", path: "/api/public/chat/messages", parameters: "limit (máximo 80)" },
          { method: "GET", path: "/api/public/live/football", parameters: "group=futbol" },
          { method: "GET", path: "/api/public/live/football-events", parameters: "eventId, league" },
          { method: "GET", path: "/api/public/live/f1" },
          { method: "GET", path: "/rss.xml", format: "RSS 2.0" },
        ],
        categories: CATEGORIES.map(({ slug, name }) => ({ slug, name })),
      }, 200, 300),
    },
  },
});
