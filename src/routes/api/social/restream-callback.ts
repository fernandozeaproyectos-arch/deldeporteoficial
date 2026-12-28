import { createFileRoute } from "@tanstack/react-router";

// Dirección de retorno de OAuth de Restream. Debe registrarse tal cual en la app
// de Restream (developers.restream.io → Applications → Redirect URI's).
export const Route = createFileRoute("/api/social/restream-callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { handleCallback } = await import("@/lib/restream.server");
        return handleCallback(request);
      },
    },
  },
});
