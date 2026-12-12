import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { buildStorySvg } from "@/lib/ig-cover.server";

// Historia 9:16 (1080x1920) con foto, categoría, titular, botón y logo.
// Se sirve como SVG; el CDN de imágenes lo convierte a JPEG para Instagram.

export const Route = createFileRoute("/api/public/ig-story/$slug")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const slug = String(params.slug).replace(/\.(svg|png|jpg)$/i, "");
        const { data } = await supabaseAdmin
          .from("articles")
          .select("image_url, title, category")
          .eq("status", "published")
          .eq("slug", slug)
          .maybeSingle();

        const src = (data?.image_url as string | null) ?? null;
        if (!src) return new Response("sin imagen", { status: 404 });

        try {
          const svg = await buildStorySvg(src, {
            title: String(data?.title ?? ""),
            category: String(data?.category ?? "deportes"),
          });
          return new Response(svg, {
            headers: {
              "content-type": "image/svg+xml; charset=utf-8",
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
