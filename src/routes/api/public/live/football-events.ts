import { createFileRoute } from "@tanstack/react-router";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "public, max-age=15",
};

export const Route = createFileRoute("/api/public/live/football-events")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const eventId = url.searchParams.get("eventId");
        const league = url.searchParams.get("league");
        if (!eventId || !league) {
          return new Response(JSON.stringify({ error: "eventId & league required" }), {
            status: 400,
            headers: { "content-type": "application/json", ...CORS },
          });
        }

        try {
          const res = await fetch(
            `https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/summary?event=${eventId}`,
            { headers: { "user-agent": "DelDeporte/1.0" } },
          );
          if (!res.ok) throw new Error(`ESPN ${res.status}`);
          const json = (await res.json()) as any;

          // commentary = minute-by-minute (long); fall back to keyEvents (gols/tarjetas)
          const raw: any[] = json.commentary ?? json.keyEvents ?? [];
          const events = raw
            .map((c: any) => ({
              minute: c.time?.displayValue ?? "",
              type: c.type?.text ?? c.play?.type?.text ?? "Jugada",
              text: c.text ?? c.play?.text ?? "",
              team: c.team?.displayName ?? c.play?.team?.displayName ?? "",
              isGoal: Boolean(c.scoringPlay ?? c.play?.scoringPlay),
            }))
            .filter((e: any) => e.text);

          // newest first
          events.reverse();

          return new Response(
            JSON.stringify({ events, updatedAt: new Date().toISOString() }),
            { headers: { "content-type": "application/json", ...CORS } },
          );
        } catch (err) {
          console.error("[live/football-events] failed", err);
          return new Response(JSON.stringify({ events: [], error: String(err) }), {
            status: 200,
            headers: { "content-type": "application/json", ...CORS },
          });
        }
      },
    },
  },
});
