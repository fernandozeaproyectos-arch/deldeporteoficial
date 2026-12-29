import { createFileRoute } from "@tanstack/react-router";
import {
  publicApiFailure,
  publicApiJson,
  publicApiMethodNotAllowed,
  publicApiOptions,
} from "@/lib/public-api";

// Directos de corresponsales en curso, para la app móvil: lo mismo que la barra EN VIVO
// y la página /directo/$slug. Solo datos públicos: nunca tokens ni claves de emisión.
export const Route = createFileRoute("/api/public/live/correspondents")({
  server: {
    handlers: {
      OPTIONS: publicApiOptions,
      POST: publicApiMethodNotAllowed,
      PUT: publicApiMethodNotAllowed,
      PATCH: publicApiMethodNotAllowed,
      DELETE: publicApiMethodNotAllowed,
      GET: async () => {
        try {
          const { liveCorrespondents } = await import("@/lib/restream.server");
          return publicApiJson(
            { lives: await liveCorrespondents(), updatedAt: new Date().toISOString() },
            200,
            30,
          );
        } catch (error) {
          return publicApiFailure(error, "live-correspondents");
        }
      },
    },
  },
});
