import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { renderStoryPng } from "@/lib/ig-cover.server";

// Historia 9:16 (1080x1920) con el logo de DelDeporte para una nota concreta.
// El texto de llamado a la acción se renderiza más arriba que en el feed
// para no tapar al logo cuando se comparta como Historia.

export const Route = createFileRoute("/api/public/ig-story/$slug")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const slug = String(params.slug).replace(/\.png$/i, "");
        const { data } = await supabaseAdmin
          .from("articles")
          .select("image_url, title, category")
          .eq("slug", slug)
          .maybeSingle();

        const src = (data?.image_url as string | null) ?? null;
        if (!src) return new Response("sin imagen", { status: 404 });

        try {
          const png = await renderStoryPng(src, new URL(request.url).origin, {
            title: String(data?.title ?? ""),
            category: String(data?.category ?? "deportes"),
          });

          return new Response(png as unknown as BodyInit, {
            headers: {
              "content-type": "image/png",
              "cache-control": "public, max-age=86400",
            },
          });
        } catch (e) {
          console.error("[ig-story]", e);
          return new Response(`historia falló: ${(e as Error).message}`, { status: 500 });
        }
      },
    },
  },
});
