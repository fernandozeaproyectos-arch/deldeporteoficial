// Directos con Restream: panel del corresponsal (conectar, comprobar, empezar) y
// página pública /directo/$slug. Administración ve y gestiona todos los perfiles;
// un corresponsal solo el suyo, resuelto por la cuenta con la que entra.
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { youtubeEmbed, youtubeId } from "./restream";

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{1,79}$/);
const slot = z.number().int().min(1).max(3);

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tablas sin tipos generados
  return supabaseAdmin as any;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- contexto del middleware
async function access(ctx: any) {
  if (!ctx.userId) throw Error("Forbidden");
  const { data: roles } = await ctx.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", ctx.userId);
  const admin = (roles ?? []).some((r: { role: string }) => r.role === "admin");
  const d = await db();
  const q = d.from("bureaus").select("slug,name").order("name");
  const { data } = admin ? await q : await q.eq("account", ctx.userId);
  const bureaus = (data ?? []) as { slug: string; name: string }[];
  if (!admin && !bureaus.length) throw Error("Forbidden");
  return { admin, bureaus };
}

function allowed(a: { admin: boolean; bureaus: { slug: string }[] }, bureau: string) {
  if (!a.bureaus.some((b) => b.slug === bureau)) throw Error("Forbidden");
}

const redirectUri = () => `${new URL(getRequest().url).origin}/api/social/restream-callback`;

export const restreamPanel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const a = await access(context);
    const r = await import("./restream.server");
    const app = await r.restreamApp();
    const st = await r.status(a.bureaus.map((b) => b.slug));
    const studio = Object.fromEntries(
      await Promise.all(a.bureaus.map(async (b) => [b.slug, !!(await r.whipUrl(b.slug))] as const)),
    );
    const chats = Object.fromEntries(
      await Promise.all(a.bureaus.map(async (b) => [b.slug, await r.webchats(b.slug)] as const)),
    );
    return {
      admin: a.admin,
      bureaus: a.bureaus,
      ...st,
      chats,
      studio,
      app: {
        configured: !!app.id && !!app.secret,
        id: a.admin && app.id ? app.id.slice(0, 4) + "••••" : "",
        hasSecret: !!app.secret,
      },
      redirectUri: redirectUri(),
      scopes: r.RESTREAM_SCOPES,
      maxSlots: r.MAX_SLOTS,
    };
  });

/** Dirección WHIP para emitir desde la web: solo el propio perfil o administración. */
export const webStudioUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({ bureau: slug }).strict().parse(v))
  .handler(async ({ context, data }) => {
    const a = await access(context);
    allowed(a, data.bureau);
    const { whipUrl } = await import("./restream.server");
    return { url: await whipUrl(data.bureau) };
  });

/** Administración configura el servidor de emisión desde la web de cada perfil. */
export const saveWebStudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z.object({ bureau: slug, url: z.string().trim().max(1000) }).strict().parse(v),
  )
  .handler(async ({ context, data }) => {
    const a = await access(context);
    if (!a.admin) throw Error("Forbidden");
    const { saveWhipUrl } = await import("./restream.server");
    await saveWhipUrl(data.bureau, data.url);
    return { ok: true };
  });

export const restreamSaveApp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        id: z.string().trim().max(200).optional(),
        secret: z.string().trim().max(400).optional(),
      })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    const a = await access(context);
    if (!a.admin) throw Error("Forbidden");
    const { saveRestreamApp } = await import("./restream.server");
    await saveRestreamApp(data.id || undefined, data.secret || undefined);
    return { ok: true };
  });

export const restreamConnect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z.object({ bureau: slug, slot: slot.default(1) }).strict().parse(v),
  )
  .handler(async ({ context, data }) => {
    const a = await access(context);
    allowed(a, data.bureau);
    const { startConnect } = await import("./restream.server");
    return { url: await startConnect(data.bureau, data.slot, context.userId!, redirectUri()) };
  });

export const restreamAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        bureau: slug,
        action: z.enum(["check", "disconnect", "label"]),
        slot: slot.default(1),
        label: z.string().trim().max(40).optional(),
      })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    const a = await access(context);
    allowed(a, data.bureau);
    const r = await import("./restream.server");
    if (data.action === "disconnect") {
      await r.disconnect(data.bureau, data.slot);
      return { live: null };
    }
    if (data.action === "label") {
      await r.setLabel(data.bureau, data.slot, data.label ?? "");
      return { live: null };
    }
    return { live: (await r.syncOne(data.bureau)) ?? null };
  });

/** Página pública del directo: solo datos públicos (título y enlaces de YouTube y TikTok). */
export const publicDirecto = createServerFn({ method: "GET" })
  .validator((v: unknown) => z.object({ slug }).strict().parse(v))
  .handler(async ({ data }) => {
    const d = await db();
    const { data: p } = await d
      .from("bureaus")
      .select("slug,name,portrait,tiktok,youtube,instagram,visible")
      .eq("slug", data.slug)
      .maybeSingle();
    if (!p?.visible) return null;
    const r = await import("./restream.server");
    await r.syncAll().catch(() => null);
    const live = (await r.activeLives()).find((l) => l.bureau === p.slug) ?? null;
    return {
      slug: p.slug as string,
      name: p.name as string,
      portrait: (p.portrait as string) || "",
      tiktokProfile: (p.tiktok as string) || "",
      youtubeProfile: (p.youtube as string) || "",
      instagramProfile: (p.instagram as string) || "",
      live: live
        ? {
            title: live.title,
            startedAt: live.started_at,
            youtubeUrl: live.youtube_url,
            youtubeId: youtubeId(live.youtube_url),
            youtubeEmbed: youtubeEmbed(live.youtube_url),
            tiktokUrl: live.tiktok_url,
            webchat: await r.webchatUrl(p.slug),
            webchats: await r.webchats(p.slug),
          }
        : null,
    };
  });

/** Página pública «Directos»: quién está en vivo y la página de directo de cada corresponsal. */
export const publicDirectos = createServerFn({ method: "GET" }).handler(async () => {
  const { liveDirectory } = await import("./restream.server");
  return liveDirectory().catch(() => []);
});
