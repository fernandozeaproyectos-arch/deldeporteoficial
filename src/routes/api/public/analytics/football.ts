import { createFileRoute } from "@tanstack/react-router";
import { analyticsQuery } from "@/lib/analytics/query";
import { getFootballAnalytics } from "@/lib/analytics/football.server";
import {
  publicApiFailure,
  publicApiJson,
  publicApiMethodNotAllowed,
  publicApiOptions,
  queryValues,
} from "@/lib/public-api";

export const Route = createFileRoute("/api/public/analytics/football")({
  server: {
    handlers: {
      OPTIONS: publicApiOptions,
      POST: publicApiMethodNotAllowed,
      PUT: publicApiMethodNotAllowed,
      PATCH: publicApiMethodNotAllowed,
      DELETE: publicApiMethodNotAllowed,
      GET: async ({ request }) => {
        try {
          const parsed = analyticsQuery.parse(queryValues(new URL(request.url)));
          return publicApiJson(await getFootballAnalytics(parsed), 200, 120);
        } catch (error) {
          return publicApiFailure(error, "analytics-football");
        }
      },
    },
  },
});
