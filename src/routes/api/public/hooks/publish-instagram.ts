import { authorizedRssRequest } from "@/lib/rss-cycle-auth.server";
import { createFileRoute } from "@tanstack/react-router";

// DelDeporte → Instagram (post + historia), sin IA externa. La selección (más
// popular primero, últimas 12 h, sin duplicados) está en src/lib/ig-selection.ts.
// ?dry=1 devuelve qué se publicaría y por qué se descarta cada nota.
async function run(limit: number, dry: boolean) {
  const { runAutoInstagram } = await import("@/lib/ig-auto.server");
  const r = await runAutoInstagram({ limit, dry });
  return { ...r, posts: r.decisions.filter((d) => d.decision === "publicar") };
}

export const Route = createFileRoute("/api/public/hooks/publish-instagram")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!(await authorizedRssRequest(request))) return new Response(null, { status: 401 });
        const url = new URL(request.url);
        const dry = url.searchParams.get("dry") === "1";
        const limit = Math.max(1, Math.min(4, Number(url.searchParams.get("limit") ?? "1")));
        return Response.json(await run(limit, dry));
      },
      POST: async ({ request }) => {
        if (!(await authorizedRssRequest(request))) return new Response(null, { status: 401 });
        let limit = 1;
        try {
          const body = (await request.json()) as { limit?: number };
          if (typeof body.limit === "number") limit = Math.max(1, Math.min(4, body.limit));
        } catch {
          /* empty body ok */
        }
        return Response.json(await run(limit, false));
      },
    },
  },
});
