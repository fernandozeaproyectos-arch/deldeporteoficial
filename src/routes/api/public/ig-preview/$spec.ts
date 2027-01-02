import { createFileRoute } from "@tanstack/react-router";
import { cardSvg, type CardPayload } from "@/lib/ig-cards";
import { duelCandidate, embedImages, teamCandidate } from "@/lib/ig-cards.server";
import { dataPayload } from "@/lib/ig-data-cards.server";
import { ISOTIPO_JPEG_B64 } from "@/lib/ig-logo";

// Vista previa de una pieza de Analytics con sus fotos reales, sin publicar ni guardar nada:
// /api/public/ig-preview/<tipo>-<liga>.<post|story>.svg
// tipo: duelo (el mejor partido de la liga en las próximas horas), ficha, titulo, descenso, goleadores, resultados.
// Solo datos públicos de Analytics. Se guarda en caché diez minutos para no repetir consultas.
const MODES = ["duelo", "ficha", "titulo", "descenso", "goleadores", "resultados"] as const;
const LEAGUES = new Set([140, 39, 262, 2, 135, 78, 61]);

export const Route = createFileRoute("/api/public/ig-preview/$spec")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const m = /^([a-z]+)-(\d{1,4})\.(post|story|wide)\.svg$/.exec(String(params.spec));
        const mode = m?.[1] as (typeof MODES)[number] | undefined;
        const league = Number(m?.[2]);
        if (!m || !mode || !MODES.includes(mode) || !LEAGUES.has(league)) return new Response("no encontrada", { status: 404 });
        try {
          const now = Date.now();
          let payload: CardPayload | null = null;
          if (mode === "duelo") payload = (await duelCandidate(now, new Set([league])))?.payload ?? null;
          else if (mode === "ficha") payload = (await teamCandidate(now, new Set([league]), new Set()))?.payload ?? null;
          else payload = await dataPayload(mode, league, now);
          if (!payload) return new Response("sin datos para esta pieza ahora", { status: 404 });
          const svg = cardSvg(await embedImages(payload), m[3] as "post" | "story" | "wide", `data:image/jpeg;base64,${ISOTIPO_JPEG_B64}`);
          return new Response(svg, {
            headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=600" },
          });
        } catch (e) {
          return new Response(`pieza falló: ${(e as Error).message}`, { status: 500 });
        }
      },
    },
  },
});
