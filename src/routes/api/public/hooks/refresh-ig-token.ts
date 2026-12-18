import { authorizedRssRequest } from "@/lib/rss-cycle-auth.server";
import { createFileRoute } from "@tanstack/react-router";
import { getIgAccessToken, refreshIgToken, saveIgAccessToken } from "@/lib/ig-token.server";

// ─────────────────────────────────────────────────────────────────────────────
// Auto-refresh del IG_ACCESS_TOKEN.
//
// Instagram long-lived tokens duran ~60 días pero pueden refrescarse a partir
// del día 1. Llama a este endpoint semanalmente desde pg_cron para mantener
// el token siempre vigente. Si el token ya está renovado en la última hora,
// no hace nada (idempotente).
// ─────────────────────────────────────────────────────────────────────────────

async function runRefresh() {
  const current = await getIgAccessToken();
  if (!current) return { ok: false, error: "No current IG token (set IG_ACCESS_TOKEN secret first)" };

  try {
    const { token, expiresIn } = await refreshIgToken(current);
    await saveIgAccessToken(token, expiresIn);
    const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();
    console.log("[refresh-ig-token] rotated, expires_at", expiresAt);
    return { ok: true, expires_in_days: Math.round(expiresIn / 86400), expires_at: expiresAt };
  } catch (e: unknown) {
    const message = "Fallo al renovar Instagram";
    console.error("[refresh-ig-token] failed", message);
    return { ok: false, error: message };
  }
}

export const Route = createFileRoute("/api/public/hooks/refresh-ig-token")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!(await authorizedRssRequest(request))) return new Response(null, { status: 401 });
        return Response.json(await runRefresh());
      },
      POST: async ({ request }) => {
        if (!(await authorizedRssRequest(request))) return new Response(null, { status: 401 });
        return Response.json(await runRefresh());
      },
    },
  },
});