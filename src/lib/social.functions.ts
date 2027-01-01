// Funciones de servidor del centro de redes (/admin/redes).
// Conectar o desconectar cuentas: solo administración. Publicar y ver
// estadísticas: el permiso "instagram" (administración y edición).
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAction } from "./editorial-access";
import { KINDS, validateDraft, type Draft, type MediaRef } from "./social/core";

const platform = z.enum(["instagram", "tiktok"]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

/** Estado de las cuentas (sin tokens), configuración pendiente y la cola. */
export const socialStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const roles = await requireAction(context as any, "instagram");
    const db = await admin();
    const [accounts, queue] = await Promise.all([
      db
        .from("social_accounts")
        .select(
          "platform,account_id,username,display_name,avatar_url,expires_at,refresh_expires_at,scopes,connected_at",
        ),
      db
        .from("social_posts")
        .select("status")
        .gte("created_at", new Date(Date.now() - 30 * 86400_000).toISOString()),
    ]);
    const failed = accounts.error ?? queue.error;
    if (failed) {
      // Tabla inexistente: la migración del centro de redes no se ha aplicado.
      if (
        ["42P01", "PGRST205"].includes(failed.code) ||
        /does not exist|schema cache/i.test(failed.message ?? "")
      )
        throw Error(
          "Falta aplicar en Supabase la migración supabase/migrations/20261218000100_social_hub.sql",
        );
      throw Error(
        "No se pudo leer el estado de las redes: " + (failed.message ?? "error desconocido"),
      );
    }
    const counts: Record<string, number> = {};
    for (const r of queue.data ?? []) counts[r.status] = (counts[r.status] ?? 0) + 1;
    const { getIgAccessToken } = await import("./ig-token.server");
    const { appCredentials, maskId } = await import("./social/credentials.server");
    const [ig, tt] = await Promise.all([appCredentials("instagram"), appCredentials("tiktok")]);
    return {
      isAdmin: roles.includes("admin"),
      accounts: accounts.data ?? [],
      legacyInstagram:
        !(accounts.data ?? []).some((a: any) => a.platform === "instagram") &&
        !!(await getIgAccessToken()),
      config: { instagram: !!ig.id && !!ig.secret, tiktok: !!tt.id && !!tt.secret },
      apps: {
        instagram: { id: maskId(ig.id), hasSecret: !!ig.secret, source: ig.source },
        tiktok: { id: maskId(tt.id), hasSecret: !!tt.secret, source: tt.source },
      },
      queue: counts,
    };
  });

/** Empieza la conexión OAuth y devuelve la dirección a la que ir. */
export const startSocialConnect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({ platform }).strict().parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context as any, "roles");
    const origin = new URL(getRequest().url).origin;
    const redirectUri = `${origin}/api/social/${data.platform}-callback`;
    const state = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    const db = await admin();
    await db
      .from("social_oauth_states")
      .delete()
      .lt("created_at", new Date(Date.now() - 600_000).toISOString());
    const saved = await db.from("social_oauth_states").insert({
      state,
      platform: data.platform,
      user_id: context.userId,
      redirect_uri: redirectUri,
    });
    if (saved.error) throw Error("No se pudo iniciar la conexión");
    if (data.platform === "instagram") {
      const { igAuthorizeUrl } = await import("./social/instagram-api.server");
      return { url: await igAuthorizeUrl(state, redirectUri), redirectUri };
    }
    const { tiktokAuthorizeUrl } = await import("./social/tiktok-api.server");
    return { url: await tiktokAuthorizeUrl(state, redirectUri), redirectUri };
  });

export const disconnectSocial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({ platform }).strict().parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context as any, "roles");
    const { readAccount, removeAccount } = await import("./social/accounts.server");
    const row = await readAccount(data.platform);
    if (row && data.platform === "tiktok") {
      const { tiktokRevoke } = await import("./social/tiktok-api.server");
      await tiktokRevoke(row.access_token);
    }
    await removeAccount(data.platform);
    return { ok: true };
  });

export const tiktokCreator = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context as any, "instagram");
    const { tiktokToken } = await import("./social/accounts.server");
    const auth = await tiktokToken();
    if (!auth) return null;
    const { tiktokCreatorInfo } = await import("./social/tiktok-api.server");
    return tiktokCreatorInfo(auth.token);
  });

/** Permiso de subida reanudable (TUS) al bucket privado social-media. */
export const socialUploadGrant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        size: z.number().int().positive().max(2_000_000_000),
        ext: z.enum(["mp4", "mov", "jpg", "jpeg", "webp"]),
        path: z.string().max(200).optional(),
      })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    await requireAction(context as any, "instagram");
    if (data.ext !== "mp4" && data.ext !== "mov" && data.size > 30_000_000)
      throw Error("Las fotos deben pesar menos de 30 MB");
    const prefix = `${context.userId}/`;
    const path =
      data.path &&
      data.path.startsWith(prefix) &&
      new RegExp(`^[0-9a-f-]{36}/[0-9a-f-]{36}\\.${data.ext}$`).test(data.path)
        ? data.path
        : `${prefix}${crypto.randomUUID()}.${data.ext}`;
    const db = await admin();
    const signed = await db.storage
      .from("social-media")
      .createSignedUploadUrl(path, { upsert: true });
    if (!signed.data) throw Error("No se pudo preparar la subida");
    return {
      signature: signed.data.token as string,
      path,
      endpoint: process.env.SUPABASE_URL!.replace(/\/$/, "") + "/storage/v1/upload/resumable/sign",
    };
  });

/** Vista previa temporal de un archivo de la cola o de la biblioteca. */
export const socialPreview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({ bucket: z.enum(["social-media", "dispatch-media"]), path: z.string().max(200) })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    await requireAction(context as any, "instagram");
    const { signedUrl } = await import("./social/media.server");
    return { url: await signedUrl({ ...data, type: "video" }, 900) };
  });

/** Vídeos y fotos de corresponsales ya subidos, para publicarlos en redes. */
export const socialLibrary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context as any, "instagram");
    const db = await admin();
    const { data, error } = await db
      .from("dispatch_files")
      .select("id,owner_id,mime,created_at,article,articles(title,author,status)")
      .order("created_at", { ascending: false })
      .limit(60);
    if (error) throw Error("No se pudo leer la biblioteca");
    return (data ?? []).map(
      (f: any): LibraryItem => ({
        id: f.id as string,
        media: {
          bucket: "dispatch-media",
          path: `${f.owner_id}/${f.id}`,
          type: f.mime === "image/jpeg" ? "image" : "video",
        } as MediaRef,
        mime: f.mime as string,
        created_at: f.created_at as string,
        article: f.article as string | null,
        title: (f.articles?.title as string) || null,
        author: (f.articles?.author as string) || null,
      }),
    );
  });

export type LibraryItem = {
  id: string;
  media: MediaRef;
  mime: string;
  created_at: string;
  article: string | null;
  title: string | null;
  author: string | null;
};

const mediaSchema = z
  .object({
    bucket: z.enum(["social-media", "dispatch-media"]),
    path: z.string().max(200),
    type: z.enum(["video", "image"]),
  })
  .strict();

const optionsSchema = z
  .object({
    shareToFeed: z.boolean().optional(),
    thumbOffsetMs: z.number().int().min(0).max(3_600_000).optional(),
    collaborators: z.array(z.string().max(40)).max(3).optional(),
    altText: z.string().max(1000).optional(),
    mode: z.enum(["direct", "inbox"]).optional(),
    privacy: z
      .enum(["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "FOLLOWER_OF_CREATOR", "SELF_ONLY"])
      .optional(),
    allowComment: z.boolean().optional(),
    allowDuet: z.boolean().optional(),
    allowStitch: z.boolean().optional(),
    brandOrganic: z.boolean().optional(),
    brandedContent: z.boolean().optional(),
    aiGenerated: z.boolean().optional(),
    coverMs: z.number().int().min(0).max(3_600_000).optional(),
    photoTitle: z.string().max(90).optional(),
    autoMusic: z.boolean().optional(),
  })
  .strict();

/** Crea una publicación por cada red elegida. */
export const createSocialPosts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        caption: z.string().max(4000),
        media: z.array(mediaSchema).min(1).max(35),
        targets: z
          .array(
            z
              .object({
                kind: z.enum(Object.keys(KINDS) as [string, ...string[]]),
                options: optionsSchema,
              })
              .strict(),
          )
          .min(1)
          .max(2),
        scheduledAt: z.string().datetime().optional(),
        articleId: z.string().regex(uuid).optional(),
        bureau: z
          .string()
          .regex(/^[a-z0-9][a-z0-9-]{1,79}$/)
          .optional(),
      })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    await requireAction(context as any, "instagram");
    const db = await admin();
    // Solo archivos que existen: los subidos al bucket social o los de corresponsales registrados.
    for (const m of data.media) {
      if (
        m.bucket === "social-media" &&
        !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(mp4|mov|jpe?g|webp)$/.test(m.path)
      )
        throw Error("Archivo no válido");
      if (m.bucket === "dispatch-media") {
        const [owner, id] = m.path.split("/");
        const f = await db
          .from("dispatch_files")
          .select("id")
          .eq("id", id)
          .eq("owner_id", owner)
          .maybeSingle();
        if (!f.data) throw Error("Archivo de corresponsal no encontrado");
      }
    }
    // Corresponsal del vídeo: el elegido o, si no, el dueño del archivo subido desde su redacción.
    let bureau: string | null = data.bureau ?? null;
    const owner = data.media.find((m) => m.bucket === "dispatch-media")?.path.split("/")[0];
    if (!bureau && owner) {
      const b = await db.from("bureaus").select("slug").eq("account", owner).maybeSingle();
      bureau = b.data?.slug ?? null;
    }
    if (bureau) {
      const b = await db.from("bureaus").select("slug").eq("slug", bureau).maybeSingle();
      if (!b.data) throw Error("Corresponsal no encontrado");
    }
    const when = data.scheduledAt ? new Date(data.scheduledAt) : new Date();
    if (when.getTime() > Date.now() + 75 * 86400_000)
      throw Error("Programa como máximo con 75 días de antelación");
    const platforms = new Set<string>();
    const rows = data.targets.map((t) => {
      const kind = t.kind as Draft["kind"];
      const draft: Draft = {
        kind,
        caption: data.caption,
        media: data.media as MediaRef[],
        options: t.options,
      };
      // Las fotos de corresponsales en dispatch-media no llevan extensión: se aceptan como JPEG.
      const check = {
        ...draft,
        media: draft.media.map((m) =>
          m.bucket === "dispatch-media" && m.type === "image" ? { ...m, path: m.path + ".jpg" } : m,
        ),
      };
      const errors = validateDraft(check);
      if (errors.length) throw Error(`${KINDS[kind].label}: ${errors.join(". ")}`);
      if (platforms.has(KINDS[kind].platform)) throw Error("Elige un solo formato por red");
      platforms.add(KINDS[kind].platform);
      return {
        platform: KINDS[kind].platform,
        kind,
        caption: data.caption,
        media: data.media,
        options: t.options,
        status: "scheduled",
        scheduled_at: when.toISOString(),
        article_id: data.articleId ?? null,
        bureau,
        created_by: context.userId,
      };
    });
    const { data: saved, error } = await db.from("social_posts").insert(rows).select("id,platform");
    if (error) throw Error("No se pudo guardar la publicación");
    return { ids: (saved ?? []).map((r: any) => r.id as string) };
  });

export const listSocialPosts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({ limit: z.number().int().min(1).max(100).default(50) })
      .strict()
      .parse(v ?? {}),
  )
  .handler(async ({ context, data }) => {
    await requireAction(context as any, "instagram");
    const db = await admin();
    const { data: rows, error } = await db
      .from("social_posts")
      .select(
        "id,platform,kind,caption,media,options,status,scheduled_at,progress,permalink,error,attempts,created_at,published_at,bureau",
      )
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (error) throw Error("No se pudo leer la cola");
    return (rows ?? []).map((r: any) => {
      // La dirección de subida de TikTok es una credencial temporal: no sale del servidor.
      const { uploadUrl: _hidden, ...progress } = r.progress ?? {};
      return { ...r, progress };
    });
  });

export const cancelSocialPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({ id: z.string().regex(uuid) })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    await requireAction(context as any, "instagram");
    const db = await admin();
    const { data: row } = await db
      .from("social_posts")
      .update({ status: "cancelled", updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("status", "scheduled")
      .is("external_id", null)
      .select("id")
      .maybeSingle();
    if (!row) throw Error("Solo se pueden cancelar publicaciones que aún no se han enviado");
    return { ok: true };
  });

/** Vuelve a intentar una publicación fallida desde cero. */
export const retrySocialPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({ id: z.string().regex(uuid) })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    await requireAction(context as any, "instagram");
    const db = await admin();
    const { data: row } = await db
      .from("social_posts")
      .update({
        status: "scheduled",
        scheduled_at: new Date().toISOString(),
        progress: {},
        external_id: null,
        attempts: 0,
        error: null,
        locked_until: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id)
      .in("status", ["failed", "cancelled"])
      .select("id")
      .maybeSingle();
    if (!row) throw Error("Solo se pueden reintentar publicaciones fallidas o canceladas");
    return { ok: true };
  });

/** Avanza la cola desde el panel (además del proceso programado). */
export const runSocialQueue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context as any, "instagram");
    const { processQueue } = await import("./social/publisher.server");
    return processQueue({ max: 3 });
  });

export const instagramInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context as any, "instagram");
    const { instagramOverview, safely } = await import("./social/insights.server");
    return safely(() => instagramOverview());
  });

export const tiktokInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context as any, "instagram");
    const { tiktokOverview, safely } = await import("./social/insights.server");
    return safely(() => tiktokOverview());
  });

/** Guarda el identificador y la clave secreta de la app de Meta o TikTok (solo administración). */
export const saveSocialApp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        platform,
        id: z
          .string()
          .trim()
          .regex(
            /^[A-Za-z0-9_-]{4,100}$/,
            "El identificador solo admite letras, números, guiones y guiones bajos",
          )
          .optional(),
        secret: z
          .string()
          .trim()
          .regex(/^[A-Za-z0-9_-]{8,200}$/, "La clave secreta no tiene un formato válido")
          .optional(),
      })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    await requireAction(context as any, "roles");
    if (!data.id && !data.secret) throw Error("Escribe al menos un dato");
    const { saveCredentials } = await import("./social/credentials.server");
    await saveCredentials(data.platform, data.id, data.secret);
    return { ok: true };
  });

export const clearSocialApp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({ platform }).strict().parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context as any, "roles");
    const { clearCredentials } = await import("./social/credentials.server");
    await clearCredentials(data.platform);
    return { ok: true };
  });

/**
 * Guarda a mano un token de Instagram (IGAA…) generado en Meta. Se comprueba
 * contra Instagram antes de guardarlo y nunca vuelve al navegador.
 */
export const saveInstagramToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        token: z
          .string()
          .trim()
          .regex(/^IG[A-Za-z0-9_-]{40,600}$/, "El token debe empezar por IG"),
      })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    await requireAction(context as any, "roles");
    const { igProfile, igRefreshToken } = await import("./social/instagram-api.server");
    let profile;
    try {
      profile = await igProfile(data.token);
    } catch {
      throw Error("Instagram no aceptó el token: comprueba que esté completo y vigente");
    }
    // Si se puede, se renueva para saber cuándo caduca (vale 60 días).
    let token = data.token,
      expiresIn = 60 * 86400;
    try {
      const fresh = await igRefreshToken(data.token);
      token = fresh.token;
      expiresIn = fresh.expiresIn;
    } catch {
      /* un token recién creado (menos de 24 h) no se puede renovar todavía */
    }
    const { saveAccount } = await import("./social/accounts.server");
    await saveAccount(
      {
        platform: "instagram",
        account_id: profile.id,
        username: profile.username,
        display_name: profile.name,
        avatar_url: profile.avatar,
        access_token: token,
        refresh_token: null,
        expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
        refresh_expires_at: null,
        scopes: [],
      },
      context.userId ?? undefined,
    );
    return { username: profile.username };
  });

/** Corresponsales a los que se puede asignar un vídeo. */
export const socialBureaus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context as any, "instagram");
    const db = await admin();
    const { data, error } = await db.from("bureaus").select("slug,name").order("name");
    if (error) throw Error("No se pudieron leer los corresponsales");
    return (data ?? []) as { slug: string; name: string }[];
  });

/** Asigna (o quita) el corresponsal de una publicación para que vea sus cifras. */
export const assignSocialPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        id: z.string().regex(uuid),
        bureau: z
          .string()
          .regex(/^[a-z0-9][a-z0-9-]{1,79}$/)
          .nullable(),
      })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    await requireAction(context as any, "instagram");
    const db = await admin();
    const { error } = await db
      .from("social_posts")
      .update({ bureau: data.bureau })
      .eq("id", data.id);
    if (error) throw Error("No se pudo asignar el corresponsal");
    return { ok: true };
  });

// ── Facebook (espejo de reels e historias) ───────────────────────────────────

export const facebookStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context as any, "instagram");
    const { fbStatus } = await import("./social/facebook.server");
    return fbStatus();
  });

export const facebookAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .discriminatedUnion("action", [
        z.object({ action: z.literal("connect") }),
        z.object({ action: z.literal("disconnect") }),
        z.object({ action: z.literal("app"), id: z.string().trim().regex(/^\d{5,25}$/).optional(), secret: z.string().trim().regex(/^[0-9a-f]{20,64}$/i).optional() }),
        z.object({ action: z.literal("page"), id: z.string().regex(/^\d{3,30}$/) }),
        z.object({ action: z.literal("settings"), reels: z.boolean().optional(), stories: z.boolean().optional() }),
        z.object({ action: z.literal("retry"), id: z.string().uuid() }),
      ])
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    await requireAction(context as any, data.action === "retry" ? "instagram" : "roles");
    const fb = await import("./social/facebook.server");
    switch (data.action) {
      case "connect": {
        const origin = new URL(getRequest().url).origin;
        return { url: await fb.fbAuthorizeUrl((context as any).userId, `${origin}/api/social/facebook-callback`) };
      }
      case "disconnect":
        await fb.disconnectFb();
        break;
      case "app":
        await fb.saveFbApp(data.id, data.secret);
        break;
      case "page":
        await fb.selectFbPage(data.id);
        break;
      case "settings":
        await fb.saveFbSettings({ reels: data.reels, stories: data.stories });
        break;
      case "retry":
        await fb.retryFacebook(data.id);
        break;
    }
    return { ok: true };
  });
