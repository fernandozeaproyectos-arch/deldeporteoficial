import { createFileRoute } from "@tanstack/react-router";
import { authorizedRssRequest } from "@/lib/rss-cycle-auth.server";

// Radar Deportivo: busca videos nuevos en los canales aprobados y retira los que ya no existen.
// Lo llama una tarea programada cada 30 minutos (docs/radar-deportivo.md) con su credencial privada.
async function run() {
  const { syncRadar } = await import("@/lib/radar.server");
  const outcome = await syncRadar();
  return Response.json(outcome, { status: outcome.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
const guarded = async ({ request }: { request: Request }) =>
  (await authorizedRssRequest(request)) ? run() : new Response(null, { status: 401 });

export const Route = createFileRoute("/api/public/hooks/sync-radar")({ server: { handlers: { POST: guarded, GET: async () => new Response(null, { status: 405, headers: { Allow: "POST" } }) } } });
