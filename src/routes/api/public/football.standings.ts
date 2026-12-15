import { createFileRoute } from "@tanstack/react-router";
import {
  publicApiFailure,
  publicApiJson,
  publicApiMethodNotAllowed,
  publicApiOptions,
  queryValues,
  standingsQuerySchema,
} from "@/lib/public-api";
import { listPublicStandings } from "@/lib/public-api.server";

export const Route = createFileRoute("/api/public/football/standings")({
  server: {
    handlers: {
      OPTIONS: publicApiOptions,
      POST: publicApiMethodNotAllowed,
      PUT: publicApiMethodNotAllowed,
      PATCH: publicApiMethodNotAllowed,
      DELETE: publicApiMethodNotAllowed,
      GET: async ({ request }) => {
        try {
          const input = standingsQuerySchema.parse(queryValues(new URL(request.url)));
          return publicApiJson(await listPublicStandings(input.league), 200, 300);
        } catch (error) {
          return publicApiFailure(error, "football-standings");
        }
      },
    },
  },
});
