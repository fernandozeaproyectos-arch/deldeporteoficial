import { createFileRoute } from "@tanstack/react-router";
import { clipVideoUrl } from "@/lib/clips.server";

export const Route = createFileRoute("/api/public/clip/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!/^[a-f0-9-]{36}$/.test(params.id)) return new Response(null, { status: 404 });
        const url = await clipVideoUrl(params.id).catch(() => null);
        return url
          ? new Response(null, {
              status: 307,
              headers: { Location: url, "Cache-Control": "private,no-store", "Referrer-Policy": "no-referrer" },
            })
          : new Response(null, { status: 404 });
      },
    },
  },
});
