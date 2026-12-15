import { createFileRoute } from "@tanstack/react-router";
import {
  fixturesQuerySchema,
  publicApiFailure,
  publicApiJson,
  publicApiMethodNotAllowed,
  publicApiOptions,
  queryValues,
} from "@/lib/public-api";
import { listPublicFixtures } from "@/lib/public-api.server";

export const Route = createFileRoute("/api/public/football/fixtures")({
  server: {
    handlers: {
      OPTIONS: publicApiOptions,
      POST: publicApiMethodNotAllowed,
      PUT: publicApiMethodNotAllowed,
      PATCH: publicApiMethodNotAllowed,
      DELETE: publicApiMethodNotAllowed,
      GET: async ({ request }) => {
        try {
          const input = fixturesQuerySchema.parse(queryValues(new URL(request.url)));
          return publicApiJson(await listPublicFixtures(input), 200, 30);
        } catch (error) {
          return publicApiFailure(error, "football-fixtures");
        }
      },
    },
  },
});
