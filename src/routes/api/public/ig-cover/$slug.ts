import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { renderCoverPng } from "@/lib/ig-cover.server";

// Portada 4:5 (1080x1350) con el logo de DelDeporte para una nota concreta.
// Instagram descarga la imagen desde esta ruta pública.

export const Route = createFileRoute("/api/public/ig-cover/$slug")({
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
          const png = await renderCoverPng(src, new URL(request.url).origin, {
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
          console.error("[ig-cover]", e);
          return new Response(`portada falló: ${(e as Error).message}`, { status: 500 });
        }
      },
    },
  },
});
