import { createFileRoute } from "@tanstack/react-router";
import { nflTeam } from "@/lib/nfl";
import { ISOTIPO_JPEG_B64 } from "@/lib/ig-logo";

// Portada propia de una nota de NFL: /api/public/nfl-cover/KC-BUF.svg (o KC.svg).
// Escudos de los equipos y la foto libre de su jugador estrella; el CDN la convierte a JPEG.
export const Route = createFileRoute("/api/public/nfl-cover/$key")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const m = /^([A-Z]{2,3})(?:-([A-Z]{2,3}))?\.svg$/.exec(String(params.key));
        const teams = m ? [m[1], m[2]].filter(Boolean).map((a) => nflTeam(a!)) : [];
        if (!teams.length || teams.some((t) => !t)) return new Response("no encontrada", { status: 404 });
        const { nflCoverSides, nflCoverSvg } = await import("@/lib/nfl.server");
        const svg = nflCoverSvg(await nflCoverSides(teams as NonNullable<(typeof teams)[number]>[]), `data:image/jpeg;base64,${ISOTIPO_JPEG_B64}`);
        return new Response(svg, { headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=21600" } });
      },
    },
  },
});
