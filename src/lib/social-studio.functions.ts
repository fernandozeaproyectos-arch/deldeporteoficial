/* eslint-disable @typescript-eslint/no-explicit-any -- el cliente de Supabase de servidor no tiene tipos generados para estas tablas (mismo patrón que el resto de src/lib/social) */
// Funciones de servidor de Social Media Studio y Social Media Analytics.
// Studio: permiso "instagram" (administración y edición).
// Analytics: administración ve todo; un corresponsal solo su propio perfil,
// resuelto en el servidor por la cuenta con la que entra (nunca por parámetro).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAction } from "./editorial-access";
import { KINDS } from "./social/core";

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{1,79}$/);
const uuid = z.string().uuid();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const platform = z.enum(["instagram", "tiktok"]);

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function rolesOf(ctx: { supabase: any; userId: string | null | undefined }) {
  if (!ctx.userId) throw Error("Forbidden");
  const { data, error } = await ctx.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", ctx.userId);
  if (error) throw Error("Forbidden");
  return (data ?? []).map((r: { role: string }) => r.role) as string[];
}

/** Perfil de corresponsal vinculado a la cuenta que entra (o null). */
async function ownBureau(userId: string) {
  const r = await (await db())
    .from("bureaus")
    .select("slug,name")
    .eq("account", userId)
    .maybeSingle();
  return (r.data ?? null) as { slug: string; name: string } | null;
}

/**
 * Acceso al Studio: administración y edición ven y gestionan todo; un
 * corresponsal solo programa y gestiona sus propios vídeos (asignados a su perfil).
 */
async function studioAccess(ctx: { supabase: any; userId: string | null | undefined }) {
  const roles = await rolesOf(ctx);
  if (roles.some((r) => r === "admin" || r === "editor"))
    return { full: true as const, bureau: null };
  const own = await ownBureau(ctx.userId!);
  if (!own) throw Error("Forbidden");
  return { full: false as const, bureau: own.slug };
}

/** Quién soy para las estadísticas de redes: admin (todo) o corresponsal (lo suyo). */
export const socialStatsAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const roles = await rolesOf(context as any);
    const admin = roles.includes("admin");
    const own = await ownBureau(context.userId!);
    const bureaus = admin
      ? (((await (await db()).from("bureaus").select("slug,name").order("name")).data ?? []) as {
          slug: string;
          name: string;
        }[])
      : [];
    return { admin, own, bureaus };
  });

export const socialAnalytics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        bureau: slug.nullable().optional(),
        platform: platform.nullable().optional(),
        from: day.optional(),
        to: day.optional(),
        refresh: z.boolean().optional(),
      })
      .strict()
      .parse(v ?? {}),
  )
  .handler(async ({ context, data }) => {
    const roles = await rolesOf(context as any);
    let bureau: string | null;
    if (roles.includes("admin")) bureau = data.bureau ?? null;
    else {
      // Un corresponsal solo puede ver su propio contenido, pida lo que pida.
      const own = await ownBureau(context.userId!);
      if (!own) throw Error("Forbidden");
      bureau = own.slug;
    }
    const now = Date.now();
    const to = data.to ? Date.parse(data.to + "T23:59:59Z") + 1000 : now;
    const from = data.from ? Date.parse(data.from + "T00:00:00Z") : to - 30 * 86400_000;
    if (!(from < to) || to - from > 400 * 86400_000)
      throw Error("Elige un periodo de hasta 400 días");
    const { analyticsReport } = await import("./social/analytics.server");
    const report = await analyticsReport(
      { bureau, platform: data.platform ?? null, from, to },
      { refresh: !!data.refresh },
    );
    // Un corresponsal no ve el total interno de la cuenta, solo su parte.
    if (!roles.includes("admin") && report.share) report.share = { ...report.share, account: null };
    return { ...report, bureau, admin: roles.includes("admin") };
  });

export const saveSocialBaseline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        bureau: slug,
        startsOn: day,
        note: z.string().max(300).optional(),
        followers: z.record(platform, z.number().int().min(0).max(1e10)).optional(),
      })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    await requireAction(context as any, "correspondentStats");
    const { setBaseline } = await import("./social/studio.server");
    await setBaseline({ ...data, userId: context.userId! });
    return { ok: true };
  });

// ── Studio ───────────────────────────────────────────────────────────────────

const media = z
  .object({
    bucket: z.enum(["social-media", "dispatch-media"]),
    path: z.string().max(200),
    type: z.enum(["video", "image"]),
  })
  .strict();
const options = z
  .record(
    z.string(),
    z.union([z.string().max(200), z.number(), z.boolean(), z.array(z.string().max(40)).max(3)]),
  )
  .refine((o) => Object.keys(o).length <= 20);
const target = z
  .object({ kind: z.enum(Object.keys(KINDS) as [string, ...string[]]), options })
  .strict();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const studioWho = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const a = await studioAccess(context as any);
    const bureaus = a.full
      ? (((await (await db()).from("bureaus").select("slug,name").order("name")).data ?? []) as {
          slug: string;
          name: string;
        }[])
      : [];
    return { ...a, bureaus };
  });

/** Permiso de subida reanudable al bucket privado social-media (también para corresponsales). */
export const studioUploadGrant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        size: z.number().int().positive().max(2_000_000_000),
        ext: z.enum(["mp4", "mov"]),
        path: z.string().max(200).optional(),
      })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    await studioAccess(context as any);
    const prefix = `${context.userId}/`;
    const path =
      data.path &&
      data.path.startsWith(prefix) &&
      new RegExp(`^[0-9a-f-]{36}/[0-9a-f-]{36}\\.${data.ext}$`).test(data.path)
        ? data.path
        : `${prefix}${crypto.randomUUID()}.${data.ext}`;
    const signed = await (await db()).storage
      .from("social-media")
      .createSignedUploadUrl(path, { upsert: true });
    if (!signed.data) throw Error("No se pudo preparar la subida");
    return {
      signature: signed.data.token as string,
      path,
      endpoint: process.env.SUPABASE_URL!.replace(/\/$/, "") + "/storage/v1/upload/resumable/sign",
    };
  });

/** Vista previa temporal de un vídeo programado (solo de los que puedes ver). */
export const studioPreview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({ path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(mp4|mov)$/) })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    const a = await studioAccess(context as any);
    if (!a.full && !data.path.startsWith(context.userId + "/")) throw Error("Forbidden");
    const { signedUrl } = await import("./social/media.server");
    return {
      url: await signedUrl({ bucket: "social-media", path: data.path, type: "video" }, 900),
    };
  });

export const studioSchedule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        batchId: uuid.optional(),
        name: z.string().trim().min(1).max(120),
        bureau: slug.nullable(),
        targets: z.array(target).min(1).max(3),
        startDate: day,
        perDay: z.number().int().min(1).max(24),
        times: z.array(time).min(1).max(24),
        timeZone: z.string().max(60),
        mode: z.enum(["append", "insert"]),
        insertFrom: z.string().datetime().optional(),
        immediate: z.boolean().optional(),
        items: z
          .array(
            z
              .object({
                media,
                caption: z.string().max(2200),
                title: z.string().max(200).optional(),
                hash: z
                  .string()
                  .regex(/^[0-9a-f]{64}$/)
                  .optional(),
                captions: z
                  .object({
                    instagram: z.string().max(2200).optional(),
                    tiktok: z.string().max(2200).optional(),
                  })
                  .strict()
                  .optional(),
                duration: z.number().min(0).max(36000).optional(),
              })
              .strict(),
          )
          .min(1)
          .max(200),
      })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    const a = await studioAccess(context as any);
    // Un corresponsal solo sube sus archivos y siempre quedan asignados a su perfil.
    if (!a.full) {
      for (const it of data.items)
        if (it.media.bucket !== "social-media" || !it.media.path.startsWith(context.userId + "/"))
          throw Error("Solo puedes programar tus propios vídeos");
      if (data.batchId) {
        const { batchBureau } = await import("./social/studio.server");
        if ((await batchBureau(data.batchId)) !== a.bureau) throw Error("Forbidden");
      }
    }
    for (const it of data.items)
      if (
        it.media.bucket === "social-media" &&
        !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(mp4|mov|jpe?g|webp)$/.test(it.media.path)
      )
        throw Error("Archivo no válido");
    const { scheduleBatch } = await import("./social/studio.server");
    const r = await scheduleBatch({
      userId: context.userId!,
      batchId: data.batchId,
      name: data.name,
      bureau: a.full ? data.bureau : a.bureau,
      targets: data.targets as any,
      plan: {
        startDate: data.startDate,
        perDay: data.perDay,
        times: data.times,
        timeZone: data.timeZone,
      },
      mode: data.mode,
      insertFrom: data.insertFrom,
      items: data.items as any,
      immediate: !!data.immediate,
    });
    // Publicar ya: se arranca al momento; el cron sigue los pasos que falten.
    if (r.ids.length) {
      const { processQueue } = await import("./social/publisher.server");
      for (const id of r.ids) await processQueue({ only: id }).catch(() => null);
    }
    return r;
  });

export const studioBatches = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const a = await studioAccess(context as any);
    const { listBatches } = await import("./social/studio.server");
    return listBatches(a.full ? null : a.bureau);
  });

export const studioDuplicates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({ hashes: z.array(z.string().regex(/^[0-9a-f]{64}$/)).max(200) })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    await studioAccess(context as any);
    const { duplicates } = await import("./social/studio.server");
    return duplicates(data.hashes);
  });

export const studioAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .discriminatedUnion("action", [
        z.object({ action: z.literal("pause"), batchId: uuid, paused: z.boolean() }).strict(),
        z.object({ action: z.literal("addStories"), batchId: uuid }).strict(),
        z
          .object({ action: z.literal("reorder"), batchId: uuid, order: z.array(uuid).max(2000) })
          .strict(),
        z.object({ action: z.literal("now"), groupId: uuid }).strict(),
        z
          .object({ action: z.literal("reschedule"), groupId: uuid, scheduledAt: z.string().datetime() })
          .strict(),
        z.object({ action: z.literal("cancel"), groupIds: z.array(uuid).min(1).max(500) }).strict(),
        z
          .object({
            action: z.literal("editVideo"),
            groupId: uuid,
            title: z.string().max(200).optional(),
            captions: z
              .object({ instagram: z.string().max(2200).optional(), tiktok: z.string().max(2200).optional() })
              .strict()
              .optional(),
            video: z
              .object({
                path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(mp4|mov)$/),
                hash: z.string().max(128).optional(),
                duration: z.number().int().min(0).max(36000).optional(),
              })
              .strict()
              .optional(),
          })
          .strict(),
        z
          .object({
            action: z.literal("edit"),
            groupIds: z.array(uuid).min(1).max(500),
            caption: z.string().max(2200).optional(),
            appendHashtags: z.array(z.string().max(60)).max(30).optional(),
            platform: platform.optional(),
            scheduledAt: z.string().datetime().optional(),
          })
          .strict(),
      ])
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    const a = await studioAccess(context as any);
    const s = await import("./social/studio.server");
    if (!a.full) {
      if ("batchId" in data && (await s.batchBureau(data.batchId)) !== a.bureau)
        throw Error("Forbidden");
      if ("groupIds" in data && !(await s.groupsBelong(data.groupIds, a.bureau)))
        throw Error("Forbidden");
      if (
        (data.action === "reschedule" || data.action === "editVideo" || data.action === "now") &&
        !(await s.groupsBelong([data.groupId], a.bureau))
      )
        throw Error("Forbidden");
    }
    if (data.action === "pause") await s.setPaused(data.batchId, data.paused);
    if (data.action === "addStories") return await s.addStories(data.batchId);
    if (data.action === "reorder")
      return { changed: await s.reorderBatch(data.batchId, data.order) };
    if (data.action === "cancel") await s.cancelGroups(data.groupIds);
    if (data.action === "edit") return { changed: await s.bulkEdit(data) };
    if (data.action === "editVideo") {
      // El archivo nuevo tiene que ser una subida de quien edita.
      if (data.video && !data.video.path.startsWith(`${(context as any).userId}/`)) throw Error("Forbidden");
      return await s.editGroup(data);
    }
    if (data.action === "reschedule")
      return { changed: await s.rescheduleGroup(data.groupId, Date.parse(data.scheduledAt)) };
    if (data.action === "now") {
      const ids = await s.publishNow(data.groupId);
      const { processQueue } = await import("./social/publisher.server");
      for (const id of ids) await processQueue({ only: id }).catch(() => null);
      return { ids };
    }
    return { ok: true };
  });

/** Publicaciones de las cuentas hechas fuera del panel, para vincularlas a un corresponsal. */
export const socialImportable = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({ platform }).strict().parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context as any, "instagram");
    const { importable } = await import("./social/analytics.server");
    return importable(data.platform);
  });

export const socialClaim = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        platform,
        bureau: slug.nullable(),
        items: z
          .array(
            z
              .object({
                id: z.string().regex(/^[0-9A-Za-z_]{1,40}$/),
                kind: z.string().max(20),
                caption: z.string().max(400),
                thumb: z.string().url().max(2000).nullable(),
                permalink: z.string().url().max(500).nullable(),
                published_at: z.string().datetime(),
              })
              .strict(),
          )
          .min(1)
          .max(200),
      })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    await requireAction(context as any, "instagram");
    // Solo se vinculan publicaciones que de verdad están en la cuenta conectada.
    const { importable } = await import("./social/analytics.server");
    const real = new Map((await importable(data.platform)).map((m) => [m.id, m]));
    const items = data.items.filter((i) => real.has(i.id)).map((i) => real.get(i.id)!);
    const { claimMedia } = await import("./social/studio.server");
    return {
      claimed: await claimMedia({
        userId: context.userId!,
        platform: data.platform,
        bureau: data.bureau,
        items,
      }),
    };
  });
