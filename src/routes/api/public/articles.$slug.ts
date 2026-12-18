import { createFileRoute } from "@tanstack/react-router";
import {
  articleSlugSchema,
  publicApiError,
  publicApiFailure,
  publicApiJson,
  publicApiMethodNotAllowed,
  publicApiOptions,
} from "@/lib/public-api";
import { getPublicArticle } from "@/lib/public-api.server";

export const Route = createFileRoute("/api/public/articles/$slug")({
  server: {
    handlers: {
      OPTIONS: publicApiOptions,
      POST: publicApiMethodNotAllowed,
      PUT: publicApiMethodNotAllowed,
      PATCH: publicApiMethodNotAllowed,
      DELETE: publicApiMethodNotAllowed,
      GET: async ({ params }) => {
        try {
          const slug = articleSlugSchema.parse(params.slug);
          const article = await getPublicArticle(slug);
          if (!article) return publicApiError(404, "not_found", "La noticia no existe o no está publicada.");
          return publicApiJson({ article });
        } catch (error) {
          return publicApiFailure(error, "article-detail");
        }
      },
    },
  },
});
