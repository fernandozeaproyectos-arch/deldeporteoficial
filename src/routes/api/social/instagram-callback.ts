import { createFileRoute } from "@tanstack/react-router";

// Dirección de retorno de OAuth. Debe registrarse tal cual en la app de
// Meta (Instagram > Inicio de sesión de la empresa).
export const Route = createFileRoute("/api/social/instagram-callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { handleCallback } = await import("@/lib/social/oauth.server");
        return handleCallback(request, "instagram");
      },
    },
  },
});
