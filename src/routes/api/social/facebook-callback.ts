import { createFileRoute } from "@tanstack/react-router";

// Dirección de retorno del inicio de sesión con Facebook. Debe registrarse tal
// cual en la app de Meta (Inicio de sesión con Facebook → URI de redirección OAuth válidos).
export const Route = createFileRoute("/api/social/facebook-callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { fbCallback } = await import("@/lib/social/facebook.server");
        return fbCallback(request);
      },
    },
  },
});
