import { createFileRoute } from "@tanstack/react-router";
import { authorizedRssRequest } from "@/lib/rss-cycle-auth.server";

// Avanza la cola de publicaciones en Instagram y TikTok y renueva los tokens.
// Programar cada minuto con pg_cron (ver docs/redes-sociales.md). Requiere el
// Bearer privado social_publish_cron_token (o rss_cron_token).
async function run() {
  const { processQueue } = await import("@/lib/social/publisher.server");
  try {
    const queue = await processQueue({ max: 5 });
    // Espejo en Facebook de los reels e historias que acaban de salir en Instagram.
    const { processFacebook } = await import("@/lib/social/facebook.server");
    await processFacebook(2).catch(() => console.error("[social-publish] facebook failed"));
    // Lecturas periódicas de los vídeos de corresponsales (evolución de vistas).
    const { snapshotAssigned } = await import("@/lib/social/bureau-stats.server");
    await snapshotAssigned().catch(() => console.error("[social-publish] snapshots failed"));
    // Seguidores de las cuentas una vez al día (para el antes y después).
    const { snapshotAccounts } = await import("@/lib/social/analytics.server");
    await snapshotAccounts().catch(() => console.error("[social-publish] account snapshot failed"));
    // Directos con Restream: detecta si un corresponsal ha empezado o terminado.
    const { syncAll } = await import("@/lib/restream.server");
    await syncAll().catch(() => console.error("[social-publish] restream sync failed"));
    // La promesa de Kelbys: agenda y goles de Cristiano (con sus propios intervalos).
    const { syncPromesa } = await import("@/lib/promesa.server");
    await syncPromesa().catch(() => console.error("[social-publish] promesa sync failed"));
    return Response.json(queue, {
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
