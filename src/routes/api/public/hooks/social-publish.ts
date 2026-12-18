import { createFileRoute } from "@tanstack/react-router";
import { authorizedRssRequest } from "@/lib/rss-cycle-auth.server";

// Avanza la cola de publicaciones en Instagram y TikTok y renueva los tokens.
// Programar cada minuto con pg_cron (ver docs/redes-sociales.md). Requiere el
// Bearer privado social_publish_cron_token (o rss_cron_token).
async function run() {
  const { processQueue } = await import("@/lib/social/publisher.server");
  try {
    return Response.json(await processQueue({ max: 5 }), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    console.error("[social-publish] failed");
    return Response.json({ ok: false }, { status: 500 });
  }
}

export const Route = createFileRoute("/api/public/hooks/social-publish")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        (await authorizedRssRequest(request)) ? run() : new Response(null, { status: 401 }),
      POST: async ({ request }) =>
        (await authorizedRssRequest(request)) ? run() : new Response(null, { status: 401 }),
    },
  },
});
