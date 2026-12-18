import { createFileRoute } from "@tanstack/react-router";

// Dirección de retorno de OAuth. Debe registrarse tal cual en la app de
// TikTok for Developers (Login Kit).
export const Route = createFileRoute("/api/social/tiktok-callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { handleCallback } = await import("@/lib/social/oauth.server");
        return handleCallback(request, "tiktok");
      },
    },
  },
});
