import { createFileRoute } from "@tanstack/react-router";
import {
  articleQuerySchema,
  publicApiFailure,
  publicApiJson,
  publicApiMethodNotAllowed,
  publicApiOptions,
  queryValues,
} from "@/lib/public-api";
import { listPublicArticles } from "@/lib/public-api.server";

export const Route = createFileRoute("/api/public/articles/")({
  server: {
    handlers: {
      OPTIONS: publicApiOptions,
      POST: publicApiMethodNotAllowed,
      PUT: publicApiMethodNotAllowed,
      PATCH: publicApiMethodNotAllowed,
      DELETE: publicApiMethodNotAllowed,
      GET: async ({ request }) => {
        try {
          const input = articleQuerySchema.parse(queryValues(new URL(request.url)));
          return publicApiJson(await listPublicArticles(input));
        } catch (error) {
          return publicApiFailure(error, "articles");
        }
      },
    },
  },
});
