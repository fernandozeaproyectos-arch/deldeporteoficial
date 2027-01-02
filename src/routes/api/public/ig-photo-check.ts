import { createFileRoute } from "@tanstack/react-router";
import { tracePlayerVisual, traceSearch, traceTeamVisual } from "@/lib/football-photos.server";

// Diagnóstico de fotos de las piezas: qué archivos libres de Wikimedia se consideran y por qué se
// descartan. Solo datos públicos. ?team=Arsenal&league=39  o  ?player=Erling Haaland&club=Manchester City
export const Route = createFileRoute("/api/public/ig-photo-check")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const q = new URL(request.url).searchParams;
        const team = (q.get("team") ?? "").slice(0, 60);
        const player = (q.get("player") ?? "").slice(0, 60);
        const club = (q.get("club") ?? "").slice(0, 60);
        const league = Number(q.get("league")) || undefined;
        const search = (q.get("search") ?? "").slice(0, 120);
        const body = search ? await traceSearch(search) : player && club ? await tracePlayerVisual(player, club) : team ? await traceTeamVisual(team, league) : null;
        if (!body) return new Response("falta team o player+club", { status: 400 });
        return new Response(JSON.stringify(body, null, 2), {
          headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
        });
      },
    },
  },
});
