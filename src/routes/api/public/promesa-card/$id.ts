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
        let cr7: string | null = null;
        let kelbys: string | null = null;
        const { fetchAsDataUrl } = await import("@/lib/ig-cover.server");
        const abs = (u: string | null | undefined) => (u ? new URL(u, "https://deldeporte.com").toString() : null);
        if (m[2] === "story") {
          const [a, b] = await Promise.all([
            s.faces.cr7Big ? fetchAsDataUrl(s.faces.cr7Big, "cover", 1080, 1260).catch(() => null) : null,
            s.faces.kelbys ? fetchAsDataUrl(abs(s.faces.kelbys)!, "cover", 240, 240, s.faces.kelbysFocal).catch(() => null) : null,
          ]);
          cr7 = a;
          kelbys = b;
        } else {
          const latest = s.photos.at(-1)?.image_url;
          if (latest) photo = await fetchAsDataUrl(latest, "cover", 1080, 1350).catch(() => null);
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
            cr7,
            kelbys,
            credit: cr7 ? "Foto: Wikimedia Commons · CC BY-SA" : null,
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
