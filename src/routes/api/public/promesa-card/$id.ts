import { createFileRoute } from "@tanstack/react-router";
import { promesaCardSvg } from "@/lib/promesa-card";
import { ISOTIPO_JPEG_B64 } from "@/lib/ig-logo";

// Imagen de la promesa de Kelbys: /api/public/promesa-card/<gol>.post.svg o .story.svg,
// o «actual» en lugar del id para el contador de hoy (tarjeta para compartir).
export const Route = createFileRoute("/api/public/promesa-card/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const m = /^([0-9a-f-]{36}|actual)\.(post|story)\.svg$/i.exec(String(params.id));
        if (!m) return new Response("no encontrada", { status: 404 });
        const { promesaState } = await import("@/lib/promesa.server");
        const s = await promesaState();
        const g = m[1] === "actual" ? s.goals.at(-1) : s.goals.find((x) => x.id === m[1]);
        if (m[1] !== "actual" && !g) return new Response("no encontrada", { status: 404 });
        let photo: string | null = null;
        const latest = s.photos.at(-1)?.image_url;
        if (latest) {
          const { fetchAsDataUrl } = await import("@/lib/ig-cover.server");
          photo = await fetchAsDataUrl(latest, "cover", 1080, m[2] === "post" ? 1350 : 1920).catch(() => null);
        }
        const svg = promesaCardSvg(
          {
            n: g?.n ?? s.count,
            goal: s.goal,
            opponent: g?.opponent ?? null,
            competition: g?.competition ?? null,
            minute: g?.minute ?? null,
            penalty: g?.penalty ?? false,
            photo,
          },
          m[2] as "post" | "story",
          `data:image/jpeg;base64,${ISOTIPO_JPEG_B64}`,
        );
        return new Response(svg, {
          headers: {
            "content-type": "image/svg+xml; charset=utf-8",
            "cache-control": m[1] === "actual" ? "public, max-age=300" : "public, max-age=86400",
          },
        });
      },
    },
  },
});
