import { authorizedRssRequest } from "@/lib/rss-cycle-auth.server";
// ─────────────────────────────────────────────────────────────────────────────
// Reprocesado del HISTÓRICO con el motor de hechos.
//
// Corre por lotes: cada llamada toma N notas aún sin `rewritten_at`, aplica la
// puerta de calidad (saneado + deduplicado + sin fragmentos en inglés) y, cuando
// hay material suficiente, vuelve a redactar la nota desde los HECHOS.
// Nunca inventa datos: si la reescritura no valida, se guarda solo el saneado.
// ─────────────────────────────────────────────────────────────────────────────
import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { reprocessBatch } from "@/lib/reprocess-articles.server";

export const Route = createFileRoute("/api/public/hooks/reprocess-articles")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!(await authorizedRssRequest(request))) return new Response(null, { status: 401 });
        const url = new URL(request.url);
        const limit = Math.max(1, Math.min(50, Number(url.searchParams.get("limit") ?? "10")));
        const includeArchived = url.searchParams.get("archived") === "1";
        try {
          const result = await reprocessBatch(supabaseAdmin, { limit, includeArchived });
          return Response.json(result);
        } catch (e: unknown) {
          const message = e instanceof Error ? e.message : "unknown";
          return Response.json({ ok: false, error: message }, { status: 500 });
        }
      },
    },
  },
});
