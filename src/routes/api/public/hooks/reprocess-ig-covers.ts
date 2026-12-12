import { authorizedRssRequest } from "@/lib/rss-cycle-auth.server";
import { createFileRoute } from "@tanstack/react-router";

/** Compatibilidad con cron antiguos: las fotografías originales se conservan. */
const preserveOriginals = async ({ request }: { request: Request }) => {
  if (!(await authorizedRssRequest(request))) return Response.json({ ok: false }, { status: 401 });
  return Response.json({
    ok: true,
    processed: 0,
    reason: "Se conservan las fotografías originales; no se generan imágenes.",
  });
};
export const Route = createFileRoute("/api/public/hooks/reprocess-ig-covers")({
  server: { handlers: { GET: preserveOriginals, POST: preserveOriginals } },
});
