import { createFileRoute } from "@tanstack/react-router";
import {
  publicApiFailure,
  publicApiJson,
  publicApiMethodNotAllowed,
  publicApiOptions,
} from "@/lib/public-api";

// Corresponsales visibles y sus piezas publicadas: lo mismo que muestra /corresponsales.
// Nunca incluye cuentas vinculadas, borradores ni archivos privados.
export const Route = createFileRoute("/api/public/correspondents")({
  server: {
    handlers: {
      OPTIONS: publicApiOptions,
      POST: publicApiMethodNotAllowed,
      PUT: publicApiMethodNotAllowed,
      PATCH: publicApiMethodNotAllowed,
      DELETE: publicApiMethodNotAllowed,
      GET: async () => {
        try {
          const { loadBureau } = await import("@/lib/bureau.server");
          const { people, projects, stories } = (await loadBureau("public")) as {
            people: unknown[];
            projects: unknown[];
            stories: unknown[];
          };
          return publicApiJson(
            { people, projects, stories, updatedAt: new Date().toISOString() },
            200,
            60,
          );
        } catch (error) {
          return publicApiFailure(error, "correspondents");
        }
      },
    },
  },
});
