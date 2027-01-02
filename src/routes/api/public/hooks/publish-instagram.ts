import { authorizedRssRequest } from "@/lib/rss-cycle-auth.server";
import { createFileRoute } from "@tanstack/react-router";

// DelDeporte → Instagram (post + historia), sin IA externa. La selección (más
// popular primero, últimas 12 h, sin duplicados) está en src/lib/ig-selection.ts.
// ?dry=1 devuelve qué se publicaría y por qué se descarta cada nota.
// Las piezas de Analytics (Duelo / Ficha del equipo, src/lib/ig-cards.server.ts)
// ocupan el turno de una noticia cuando toca una; si fallan, sale la noticia.
async function analyticsCard(dry: boolean) {
  try {
    const { planCard, publishCard } = await import("@/lib/ig-cards.server");
    const plan = await planCard();
    if (!plan.candidate || dry) return { plan: { due: plan.due, why: plan.why }, published: null };
    const { getIgAccessToken } = await import("@/lib/ig-token.server");
    const token = await getIgAccessToken();
    if (!token) return { plan: { due: plan.due, why: plan.why }, published: null };
    const published = await publishCard(token, plan.candidate);
    return { plan: { due: plan.due, why: plan.why }, published };
  } catch (e) {
    return { plan: null, published: null, error: (e as Error).message.slice(0, 200) };
  }
}

// Previas de partidos importantes (notas en la web, src/lib/previa.server.ts).
async function previas(dry: boolean) {
  try {
    const { runPrevias } = await import("@/lib/previa.server");
    const r = await runPrevias({ dry });
    return r.decisions.map(({ html: _h, ...d }) => d);
  } catch (e) {
    return [{ error: (e as Error).message.slice(0, 200) }];
  }
}

// Sin ninguna noticia de las prioridades, sale una pieza de datos (resultados, título,
// descenso o goleadores de las ligas prioritarias). src/lib/ig-data-cards.server.ts
async function dataCard(dry: boolean) {
  try {
    const { planDataCard } = await import("@/lib/ig-data-cards.server");
    const plan = await planDataCard();
    if (!plan.candidate || dry) return { plan: { due: plan.due, why: plan.why }, published: null };
    const { getIgAccessToken } = await import("@/lib/ig-token.server");
    const token = await getIgAccessToken();
    if (!token) return { plan: { due: plan.due, why: plan.why }, published: null };
    const { publishCard } = await import("@/lib/ig-cards.server");
    const published = await publishCard(token, plan.candidate);
    return { plan: { due: plan.due, why: plan.why }, published };
  } catch (e) {
    return { plan: null, published: null, error: (e as Error).message.slice(0, 200) };
  }
}

async function run(limit: number, dry: boolean) {
  const previa = await previas(dry);
  const card = { ...(await analyticsCard(dry)), previa };
  if (card.published) return { ok: true, dry, card, decisions: [], posts: [] };
  const { runAutoInstagram } = await import("@/lib/ig-auto.server");
  const r = await runAutoInstagram({ limit, dry });
  const posts = r.decisions.filter((d) => d.decision === "publicar");
  const data = posts.length ? null : await dataCard(dry);
  return { ...r, card, data, posts };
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
