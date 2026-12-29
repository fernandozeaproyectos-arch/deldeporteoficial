import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { buildCoverSvg, isCoverVariant } from "@/lib/ig-cover.server";

// Portada 4:5 (1080x1350) con foto, categoría, titular y logo de DelDeporte.
// Se sirve como SVG; el CDN de imágenes lo convierte a JPEG para Instagram.

export const Route = createFileRoute("/api/public/ig-cover/$slug")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        // "{slug}.{diseño}.svg" elige uno de los cuatro diseños; sin él, el clásico.
        let slug = String(params.slug).replace(/\.(svg|png|jpg)$/i, "");
        const tail = slug.match(/\.([a-z]+)$/)?.[1];
        const variant = isCoverVariant(tail) ? tail : undefined;
        if (variant) slug = slug.slice(0, -(variant.length + 1));
        const { data } = await supabaseAdmin
          .from("articles")
          .select("image_url, title, category")
          .eq("status", "published")
          .eq("slug", slug)
          .maybeSingle();

        const src = (data?.image_url as string | null) ?? null;
        if (!src) return new Response("sin imagen", { status: 404 });

        try {
          const svg = await buildCoverSvg(src, {
            title: String(data?.title ?? ""),
            category: String(data?.category ?? "deportes"),
            variant,
          });
          return new Response(svg, {
            headers: {
              "content-type": "image/svg+xml; charset=utf-8",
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
