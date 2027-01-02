import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { cardSvg, type CardPayload } from "@/lib/ig-cards";
import { duelVisuals, embedImages } from "@/lib/ig-cards.server";
import { ISOTIPO_JPEG_B64 } from "@/lib/ig-logo";

// Imagen de una pieza de Analytics: /api/public/ig-card/<id>.post.svg o .story.svg.
// Solo datos públicos de Analytics; el CDN de imágenes la convierte a JPEG para Instagram.
export const Route = createFileRoute("/api/public/ig-card/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const m = /^([0-9a-f-]{36})\.(post|story|wide)\.svg$/i.exec(String(params.id));
        if (!m) return new Response("no encontrada", { status: 404 });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tabla sin tipos generados
        const { data } = await (supabaseAdmin as any)
          .from("ig_card_posts")
          .select("payload")
          .eq("id", m[1])
          .maybeSingle();
        if (!data?.payload) return new Response("no encontrada", { status: 404 });
        try {
          let raw = data.payload as CardPayload;
          // Portadas de partido guardadas sin fondo: se completan al vuelo con figuras y estadio.
          if (raw.kind === "duelo" && !raw.stadium && !raw.a.star && raw.league?.id) {
            const v = await duelVisuals(raw.a.name, raw.b.name, raw.league.id).catch(() => null);
            if (v) raw = { ...raw, a: { ...raw.a, star: v.aStar }, b: { ...raw.b, star: v.bStar }, stadium: v.stadium, credits: v.credits };
          }
          const payload = await embedImages(raw);
          const svg = cardSvg(
            payload,
            m[2] as "post" | "story" | "wide",
            `data:image/jpeg;base64,${ISOTIPO_JPEG_B64}`,
          );
          return new Response(svg, {
            headers: {
              "content-type": "image/svg+xml; charset=utf-8",
              "cache-control": "public, max-age=3600",
            },
          });
        } catch (e) {
          return new Response(`pieza falló: ${(e as Error).message}`, { status: 500 });
        }
      },
    },
  },
});
