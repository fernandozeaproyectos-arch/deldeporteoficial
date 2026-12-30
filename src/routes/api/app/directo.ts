import { createFileRoute } from "@tanstack/react-router";

// Emisión desde la app móvil de DelDeporte.
// GET  → datos para emitir por RTMP a la cuenta de Restream del corresponsal (cuenta 1 salvo ?cuenta=2|3).
// POST → «Comprobar ahora»: la web busca el directo en curso y lo muestra al momento.
// Autenticación: Authorization: Bearer <token de sesión de Supabase del usuario de la app>.
// Un corresponsal solo obtiene lo suyo; administración puede indicar ?perfil=<slug>.
const NO_STORE = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store, private",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: NO_STORE });

async function who(request: Request) {
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tablas sin tipos generados
  const db = supabaseAdmin as any;
  const { data: u } = await db.auth.getUser(token);
  const userId = u?.user?.id as string | undefined;
  if (!userId) return null;
  const url = new URL(request.url);
  const wanted = url.searchParams.get("perfil") ?? "";
  const slot = Math.min(3, Math.max(1, Number(url.searchParams.get("cuenta") ?? 1) || 1));
  const { data: roles } = await db.from("user_roles").select("role").eq("user_id", userId);
  const admin = (roles ?? []).some((r: { role: string }) => r.role === "admin");
  let q = db.from("bureaus").select("slug,name").order("name");
  q = admin && /^[a-z0-9][a-z0-9-]{1,79}$/.test(wanted) ? q.eq("slug", wanted) : q.eq("account", userId);
  const { data: bureaus } = await q.limit(1);
  const bureau = bureaus?.[0] as { slug: string; name: string } | undefined;
  return bureau ? { bureau, slot } : "sin-perfil";
}

export const Route = createFileRoute("/api/app/directo")({
  server: {
    handlers: {
      OPTIONS: () => new Response(null, { status: 204, headers: NO_STORE }),
      GET: async ({ request }) => {
        const w = await who(request).catch(() => null);
        if (!w) return json({ error: "Inicia sesión en la app" }, 401);
        if (w === "sin-perfil") return json({ error: "Tu usuario no tiene perfil de corresponsal" }, 403);
        try {
          const { ingestFor, webchats } = await import("@/lib/restream.server");
          const chats = await webchats(w.bureau.slug).catch(() => []);
          return json({
            perfil: w.bureau.slug,
            nombre: w.bureau.name,
            cuenta: w.slot,
            ...(await ingestFor(w.bureau.slug, w.slot)),
            chats,
            pagina: `https://deldeporte.com/directo/${w.bureau.slug}`,
          });
        } catch (e) {
          return json({ error: e instanceof Error ? e.message : "No disponible" }, 409);
        }
      },
      POST: async ({ request }) => {
        const w = await who(request).catch(() => null);
        if (!w) return json({ error: "Inicia sesión en la app" }, 401);
        if (w === "sin-perfil") return json({ error: "Tu usuario no tiene perfil de corresponsal" }, 403);
        try {
          const { syncOne } = await import("@/lib/restream.server");
          const live = await syncOne(w.bureau.slug);
          return json({ enDirecto: !!live, titulo: live?.title ?? null });
        } catch (e) {
          return json({ error: e instanceof Error ? e.message : "No disponible" }, 409);
        }
      },
    },
  },
});
