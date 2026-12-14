import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { articlesSitemapResponse } from "@/lib/sitemap-articles.server";
export const Route = createFileRoute("/archivo-sitemap/$page")({
  server: {
    handlers: {
      GET: ({ params }) => {
        const page = Number(/^([1-9]\d{0,4})\.xml$/.exec(params.page)?.[1]);
        if (!Number.isInteger(page) || page < 5 || page > 49997)
          return new Response(null, { status: 404 });
        return articlesSitemapResponse(page);
      },
    },
  },
});
