import { createFileRoute } from "@tanstack/react-router";

// Giphy public beta key — truly anonymous, intended for prototyping.
// Replace with a server-side env var (process.env.GIPHY_API_KEY) later if needed.
const GIPHY_KEY = process.env.GIPHY_API_KEY || "dc6zaTOxFJmzC";

const TRENDING_FALLBACK = [
  "world cup celebration",
  "soccer goal",
  "futbol mundial",
  "messi celebration",
  "football crazy",
];

async function callGiphy(endpoint: string, params: Record<string, string>) {
  const url = new URL(`https://api.giphy.com/v1/gifs/${endpoint}`);
  url.searchParams.set("api_key", GIPHY_KEY);
  url.searchParams.set("rating", "pg-13");
  url.searchParams.set("lang", "es");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`giphy ${res.status}`);
  const json: any = await res.json();
  const data: any[] = Array.isArray(json.data) ? json.data : [];
  return data.map((g) => ({
    id: g.id,
    title: g.title || "",
    preview:
      g.images?.fixed_width_small?.url ||
      g.images?.fixed_height_small?.url ||
      g.images?.preview_gif?.url,
    url:
      g.images?.fixed_height?.url ||
      g.images?.original?.url,
    width: Number(g.images?.fixed_height?.width || 200),
    height: Number(g.images?.fixed_height?.height || 200),
  })).filter((g) => !!g.url);
}

export const Route = createFileRoute("/api/public/gifs/search")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const url = new URL(request.url);
          const q = (url.searchParams.get("q") || "").trim().slice(0, 80);
          const limit = Math.min(24, Math.max(8, Number(url.searchParams.get("limit") || 20)));
          let gifs;
          if (!q) {
            // Trending → biased to mundial/football
            const term = TRENDING_FALLBACK[Math.floor(Math.random() * TRENDING_FALLBACK.length)]!;
            gifs = await callGiphy("search", { q: term, limit: String(limit) });
          } else {
            gifs = await callGiphy("search", { q, limit: String(limit) });
          }
          return new Response(JSON.stringify({ gifs }), {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": "public, max-age=60",
            },
          });
        } catch (e: any) {
          return new Response(JSON.stringify({ gifs: [], error: String(e?.message ?? e) }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
