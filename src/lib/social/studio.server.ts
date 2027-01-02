/* eslint-disable @typescript-eslint/no-explicit-any -- el cliente de Supabase de servidor no tiene tipos generados para estas tablas (mismo patrón que el resto de src/lib/social) */
// Social Media Studio: lotes de vídeos programados automáticamente en la cola
// social_posts (la misma que publica el proceso de cada minuto). Solo servidor.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { KINDS, validateDraft, withStudioCredit, type Draft, type MediaRef } from "./core";
import { insertInto, reorder, slots, type Plan } from "./studio";

const db = supabaseAdmin as any;
const MIGRATION =
  "Falta aplicar en Supabase la migración supabase/migrations/20261224000100_social_studio_analytics.sql";

function check(error: any, what: string) {
  if (!error) return;
  if (
    ["42P01", "42703", "PGRST204", "PGRST205"].includes(error.code) ||
    /does not exist|schema cache|column/i.test(error.message ?? "")
  )
    throw Error(MIGRATION);
  throw Error(what);
}

export type Target = { kind: Draft["kind"]; options: Draft["options"] };
export type StudioItem = {
  media: MediaRef;
  caption: string;
  title?: string;
  hash?: string;
  captions?: Partial<Record<"instagram" | "tiktok", string>>;
  duration?: number;
};

/** Publicaciones del panel que ya usan alguno de estos archivos (por huella). */
export async function duplicates(hashes: string[]) {
  if (!hashes.length) return [];
  const r = await db
    .from("social_posts")
    .select("file_hash,platform,status,scheduled_at,title")
    .in("file_hash", hashes)
    .neq("status", "cancelled")
    .limit(500);
  check(r.error, "No se pudieron comprobar duplicados");
  return r.data as {
    file_hash: string;
    platform: string;
    status: string;
    scheduled_at: string;
    title: string | null;
  }[];
}

function validateTargets(targets: Target[]) {
  const platforms = new Set<string>();
  for (const t of targets) {
    if (!KINDS[t.kind]) throw Error("Formato desconocido");
    // La historia acompaña al reel: es la única pareja permitida en una misma red.
    if (t.kind === "story") continue;
    const p = KINDS[t.kind].platform;
    if (platforms.has(p)) throw Error("Elige un solo formato por red");
    platforms.add(p);
  }
  if (targets.filter((t) => t.kind === "story").length > 1) throw Error("Elige un solo formato por red");
}

/** Duración máxima de un vídeo en una historia de Instagram. */
export const STORY_MAX_S = 60;
/** La historia solo se programa si el vídeo cabe en ella (si no se conoce la duración, se intenta). */
export const wanted = (t: Pick<Target, "kind">, it: { duration?: number | null }) =>
  t.kind !== "story" || !(it.duration && it.duration > STORY_MAX_S);

/** Crea un lote o añade vídeos a uno existente (al final o desde una fecha). */
export async function scheduleBatch(input: {
  userId: string;
  batchId?: string;
  name: string;
  bureau: string | null;
  targets: Target[];
  plan: Plan;
  mode: "append" | "insert";
  insertFrom?: string;
  items: StudioItem[];
  now?: number;
  /** Publicar ya: todos los vídeos salen ahora mismo, con prioridad, en una programación nueva. */
  immediate?: boolean;
}) {
  const now = input.now ?? Date.now();
  if (input.immediate && input.items.length > 10)
    throw Error("Para publicar al momento sube como máximo 10 vídeos a la vez");
  validateTargets(input.targets);
  if (input.bureau) {
    const b = await db.from("bureaus").select("slug").eq("slug", input.bureau).maybeSingle();
    if (!b.data) throw Error("Corresponsal no encontrado");
  }
  // Cada vídeo debe ser válido para cada red antes de guardar nada.
  for (const [i, it] of input.items.entries())
    for (const t of input.targets.filter((t) => wanted(t, it))) {
      const credited = withStudioCredit(t.kind, it.captions?.[KINDS[t.kind].platform] ?? it.caption, t.options);
      const errors = validateDraft({
        kind: t.kind,
        caption: credited.caption,
        media: [it.media],
        options: credited.options,
      });
      if (errors.length)
        throw Error(`Vídeo ${i + 1} (${KINDS[t.kind].label}): ${errors.join(". ")}`);
    }

  let batchId = input.immediate ? undefined : input.batchId;
  if (batchId) {
    const r = await db
      .from("social_batches")
      .update({
        name: input.name,
        bureau: input.bureau,
        targets: input.targets,
        time_zone: input.plan.timeZone,
        per_day: input.plan.perDay,
        times: input.plan.times,
        updated_at: new Date(now).toISOString(),
      })
      .eq("id", batchId)
      .select("id")
      .maybeSingle();
    check(r.error, "No se pudo actualizar la programación");
    if (!r.data) throw Error("Programación no encontrada");
  } else {
    const r = await db
      .from("social_batches")
      .insert({
        name: input.name,
        bureau: input.bureau,
        targets: input.targets,
        time_zone: input.plan.timeZone,
        per_day: input.plan.perDay,
        times: input.plan.times,
        start_date: input.plan.startDate,
        created_by: input.userId,
      })
      .select("id")
      .single();
    check(r.error, "No se pudo crear la programación");
    batchId = r.data.id as string;
  }

  // Huecos ya ocupados del lote (un hueco = un vídeo, aunque vaya a dos redes).
  const existing = await groupsOf(batchId!);
  let dates: number[];
  let moved: { id: string; at: number }[] = [];
  if (input.immediate) {
    dates = input.items.map(() => now);
  } else if (input.mode === "insert" && input.insertFrom) {
    const r = insertInto(
      input.plan,
      existing.filter((g) => g.status === "scheduled").map((g) => ({ id: g.id, at: g.at })),
      input.items.length,
      Date.parse(input.insertFrom),
      now,
    );
    dates = r.newSlots;
    moved = r.moved;
  } else {
    const last = existing.reduce((a, g) => Math.max(a, g.at), -Infinity);
    dates = slots(input.plan, input.items.length, {
      after: Number.isFinite(last) ? last : undefined,
      now,
    });
  }
  if (dates[dates.length - 1] > now + 400 * 86400_000)
    throw Error("La programación pasaría de 400 días: reduce los vídeos o sube los vídeos por día");

  const rows = input.items.flatMap((it, i) => {
    const group = crypto.randomUUID();
    return input.targets.filter((t) => wanted(t, it)).map((t) => {
      const credited = withStudioCredit(t.kind, it.captions?.[KINDS[t.kind].platform] ?? it.caption, t.options);
      return {
      platform: KINDS[t.kind].platform,
      kind: t.kind,
      caption: credited.caption,
      media: [it.media],
      options: credited.options,
      status: "scheduled",
      scheduled_at: new Date(dates[i]).toISOString(),
      bureau: input.bureau,
      created_by: input.userId,
      batch_id: batchId,
      group_id: group,
      title: it.title?.slice(0, 200) || null,
      file_hash: it.hash ?? null,
      duration_s: it.duration ?? null,
      ...(input.immediate ? { priority: true } : {}),
      };
    });
  });
  const ids: string[] = [];
  for (let i = 0; i < rows.length; i += 200) {
    const r = await db.from("social_posts").insert(rows.slice(i, i + 200)).select("id");
    check(r.error, "No se pudieron guardar las publicaciones");
    for (const x of r.data ?? []) ids.push(x.id as string);
  }
  for (const m of moved)
    await db
      .from("social_posts")
      .update({ scheduled_at: new Date(m.at).toISOString() })
      .eq("group_id", m.id)
      .eq("status", "scheduled");
  return {
    batchId: batchId!,
    ids: input.immediate ? ids : [],
    created: input.items.length,
    // Vídeos de más de 60 s: Instagram no los acepta como historia, así que solo salen como reel.
    storiesSkipped: input.targets.some((t) => t.kind === "story") ? input.items.filter((it) => !wanted({ kind: "story" } as Target, it)).length : 0,
    moved: moved.length,
    first: new Date(dates[0]).toISOString(),
    last: new Date(dates[dates.length - 1]).toISOString(),
  };
}

/** Vídeos (grupos) de un lote con su estado por red. */
async function groupsOf(batchId: string) {
  const r = await db
    .from("social_posts")
    .select("id,group_id,platform,status,scheduled_at")
    .eq("batch_id", batchId)
    .limit(3000);
  check(r.error, "No se pudo leer la programación");
  const m = new Map<string, { id: string; at: number; status: string }>();
  for (const p of r.data ?? []) {
    const id = p.group_id ?? p.id;
    const g = m.get(id);
    const at = Date.parse(p.scheduled_at);
    if (!g) m.set(id, { id, at, status: p.status });
    else if (p.status === "scheduled") g.status = "scheduled";
  }
  return [...m.values()];
}

export async function batchBureau(batchId: string) {
  const r = await db.from("social_batches").select("bureau").eq("id", batchId).maybeSingle();
  check(r.error, "No se pudo leer la programación");
  return (r.data?.bureau ?? null) as string | null;
}

/** ¿Todas estas publicaciones pertenecen a este corresponsal? */
export async function groupsBelong(groupIds: string[], bureau: string) {
  const r = await db.from("social_posts").select("bureau").in("group_id", groupIds).limit(2000);
  check(r.error, "No se pudo comprobar");
  return (r.data ?? []).length > 0 && (r.data ?? []).every((p: any) => p.bureau === bureau);
}

export async function listBatches(bureau: string | null) {
  let q = db
    .from("social_batches")
    .select("id,name,bureau,targets,time_zone,per_day,times,start_date,paused,created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (bureau) q = q.eq("bureau", bureau);
  const b = await q;
  check(b.error, "No se pudieron leer las programaciones");
  const ids = (b.data ?? []).map((x: any) => x.id);
  const posts = ids.length
    ? await db
        .from("social_posts")
        .select(
          "id,batch_id,group_id,platform,kind,status,scheduled_at,published_at,title,caption,media,permalink,error,attempts,priority,thumb",
        )
        .in("batch_id", ids)
        .order("scheduled_at", { ascending: true })
        .limit(5000)
    : { data: [], error: null };
  check(posts.error, "No se pudieron leer las publicaciones");
  return (b.data ?? []).map((x: any) => ({
    ...x,
    posts: (posts.data ?? []).filter((p: any) => p.batch_id === x.id),
  })) as BatchRow[];
}

export async function setPaused(batchId: string, paused: boolean) {
  const r = await db
    .from("social_batches")
    .update({ paused, updated_at: new Date().toISOString() })
    .eq("id", batchId);
  check(r.error, "No se pudo cambiar la programación");
}

/** Reordena los vídeos pendientes del lote conservando las mismas fechas. */
export async function reorderBatch(batchId: string, order: string[]) {
  const pending = (await groupsOf(batchId)).filter((g) => g.status === "scheduled");
  const plan = reorder(
    pending.map((g) => ({ id: g.id, at: g.at })),
    order,
  );
  for (const p of plan)
    await db
      .from("social_posts")
      .update({ scheduled_at: new Date(p.at).toISOString() })
      .eq("group_id", p.id)
      .eq("status", "scheduled");
  return plan.length;
}

/** Publicación prioritaria: sale en el siguiente minuto; el resto del lote sigue igual. */
export async function publishNow(groupId: string) {
  const r = await db
    .from("social_posts")
    .update({ scheduled_at: new Date().toISOString(), priority: true })
    .eq("group_id", groupId)
    .eq("status", "scheduled")
    .select("id");
  check(r.error, "No se pudo adelantar la publicación");
  return (r.data ?? []).map((x: any) => x.id as string);
}

/** Edición masiva de vídeos pendientes: texto, hashtags al final o nueva fecha de uno. */
export async function bulkEdit(input: {
  groupIds: string[];
  caption?: string;
  appendHashtags?: string[];
  platform?: "instagram" | "tiktok";
  scheduledAt?: string;
}) {
  const { withHashtags } = await import("./studio");
  const r = await db
    .from("social_posts")
    .select("id,platform,kind,caption,group_id")
    .in("group_id", input.groupIds)
    .eq("status", "scheduled")
    .limit(2000);
  check(r.error, "No se pudieron leer las publicaciones");
  let n = 0;
  for (const p of r.data ?? []) {
    if (input.platform && p.platform !== input.platform) continue;
    const patch: Record<string, unknown> = {};
    let caption = input.caption ?? p.caption;
    if (input.appendHashtags?.length) caption = withHashtags(caption, input.appendHashtags);
    // Al editar, la mención a @elkelbys se conserva en los reels.
    caption = withStudioCredit(p.kind, caption, {}).caption;
    if (caption !== p.caption) patch.caption = caption.slice(0, 2200);
    if (input.scheduledAt && input.groupIds.length === 1)
      patch.scheduled_at = new Date(input.scheduledAt).toISOString();
    if (Object.keys(patch).length) {
      await db
        .from("social_posts")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", p.id);
      n++;
    }
  }
  return n;
}

/**
 * Reprograma un vídeo a mano. Vale para los pendientes y para los fallidos, que
 * vuelven a la cola con los intentos a cero. Lo publicado o en proceso no se toca.
 */
export async function rescheduleGroup(groupId: string, at: number) {
  if (!Number.isFinite(at) || at < Date.now() - 60_000) throw Error("Elige una fecha y hora futuras");
  const r = await db
    .from("social_posts")
    .update({
      scheduled_at: new Date(at).toISOString(),
      status: "scheduled",
      error: null,
      attempts: 0,
      locked_until: null,
      updated_at: new Date().toISOString(),
    })
    .eq("group_id", groupId)
    .in("status", ["scheduled", "failed"])
    .select("id");
  check(r.error, "No se pudo reprogramar");
  if (!r.data?.length) throw Error("Este vídeo ya no está pendiente");
  return r.data.length;
}

/**
 * Edita un vídeo programado antes de que salga: título, textos por red y el propio
 * archivo. Solo toca lo pendiente; lo publicado o en proceso queda como está.
 * Si el vídeo nuevo dura más de lo que admite una historia, la historia se cancela.
 */
export async function editGroup(input: {
  groupId: string;
  title?: string;
  captions?: { instagram?: string; tiktok?: string };
  video?: { path: string; hash?: string; duration?: number };
}) {
  const r = await db
    .from("social_posts")
    .select("id,platform,kind,caption,media")
    .eq("group_id", input.groupId)
    .eq("status", "scheduled")
    .limit(10);
  check(r.error, "No se pudo leer el vídeo");
  const rows = (r.data ?? []) as any[];
  if (!rows.length) throw Error("Este vídeo ya no está pendiente: no se puede editar");
  const now = new Date().toISOString();
  let changed = 0;
  let storyDropped = false;
  for (const p of rows) {
    const patch: Record<string, unknown> = {};
    if (input.title !== undefined) patch.title = input.title.trim().slice(0, 200) || null;
    const c = input.captions?.[p.platform as "instagram" | "tiktok"];
    const credited = c === undefined ? undefined : withStudioCredit(p.kind, c, {}).caption;
    if (credited !== undefined && credited !== p.caption) patch.caption = credited.slice(0, 2200);
    if (input.video) {
      if (p.kind === "story" && !wanted({ kind: "story" }, { duration: input.video.duration ?? null })) {
        const w = await db.from("social_posts").update({ status: "cancelled", updated_at: now }).eq("id", p.id);
        check(w.error, "No se pudo actualizar la historia");
        storyDropped = true;
        changed++;
        continue;
      }
      patch.media = [{ bucket: "social-media", path: input.video.path, type: "video" }];
      patch.file_hash = input.video.hash ?? null;
      patch.duration_s = input.video.duration ?? null;
      patch.thumb = null;
    }
    if (!Object.keys(patch).length) continue;
    const w = await db
      .from("social_posts")
      .update({ ...patch, updated_at: now })
      .eq("id", p.id)
      .eq("status", "scheduled");
    check(w.error, "No se pudo guardar el cambio");
    changed++;
  }
  return { changed, storyDropped };
}

/** Cancela vídeos pendientes de un lote (no toca lo ya publicado). */
export async function cancelGroups(groupIds: string[]) {
  const r = await db
    .from("social_posts")
    .update({ status: "cancelled" })
    .in("group_id", groupIds)
    .eq("status", "scheduled");
  check(r.error, "No se pudo cancelar");
}

/** Vincula publicaciones hechas fuera del panel para medirlas (sin volver a publicarlas). */
export async function claimMedia(input: {
  userId: string;
  platform: "instagram" | "tiktok";
  bureau: string | null;
  items: {
    id: string;
    kind: string;
    caption: string;
    thumb: string | null;
    permalink: string | null;
    published_at: string;
  }[];
}) {
  const rows = input.items.map((m) => ({
    platform: input.platform,
    kind: KINDS[m.kind as Draft["kind"]]
      ? m.kind
      : input.platform === "tiktok"
        ? "tiktok_video"
        : "reel",
    caption: m.caption ?? "",
    media: [],
    options: {},
    status: "published",
    scheduled_at: m.published_at,
    published_at: m.published_at,
    media_id: m.id,
    external_id: m.id,
    permalink: m.permalink,
    thumb: m.thumb,
    bureau: input.bureau,
    origin: "imported",
    created_by: input.userId,
  }));
  if (!rows.length) return 0;
  const r = await db.from("social_posts").insert(rows);
  check(r.error, "No se pudieron vincular las publicaciones (quizá alguna ya estaba vinculada)");
  return rows.length;
}

export async function setBaseline(input: {
  bureau: string;
  startsOn: string;
  note?: string;
  followers?: Record<string, number>;
  userId: string;
}) {
  const r = await db.from("social_baselines").upsert({
    bureau: input.bureau,
    starts_on: input.startsOn,
    note: input.note ?? null,
    followers: input.followers ?? {},
    updated_by: input.userId,
    updated_at: new Date().toISOString(),
  });
  check(r.error, "No se pudo guardar la fecha base");
}

export type BatchPost = {
  id: string;
  batch_id: string;
  group_id: string | null;
  platform: "instagram" | "tiktok";
  kind: string;
  status: string;
  scheduled_at: string;
  published_at: string | null;
  title: string | null;
  caption: string;
  media: { bucket: string; path: string; type: string }[];
  permalink: string | null;
  error: string | null;
  attempts: number;
  priority: boolean;
  thumb: string | null;
};
export type BatchRow = {
  id: string;
  name: string;
  bureau: string | null;
  targets: { kind: string; options: Record<string, string | number | boolean | string[]> }[];
  time_zone: string;
  per_day: number;
  times: string[];
  start_date: string;
  paused: boolean;
  created_at: string;
  posts: BatchPost[];
};

/**
 * Añade la historia de Instagram a los reels pendientes de un lote que aún no la tienen:
 * mismo vídeo, misma hora y mismo grupo, así se reprograma o cancela junto al reel.
 */
export async function addStories(batchId: string) {
  const r = await db
    .from("social_posts")
    .select("group_id,kind,status,platform,media,scheduled_at,bureau,created_by,title,file_hash,duration_s,caption")
    .eq("batch_id", batchId)
    .eq("platform", "instagram")
    .limit(3000);
  check(r.error, "No se pudo leer la programación");
  const rows = (r.data ?? []) as any[];
  const withStory = new Set(rows.filter((p) => p.kind === "story").map((p) => p.group_id));
  const reels = rows.filter((p) => p.kind === "reel" && p.status === "scheduled" && !withStory.has(p.group_id));
  const fit = reels.filter((p) => wanted({ kind: "story" }, { duration: p.duration_s }));
  const add = fit.map((p) => ({
    platform: "instagram",
    kind: "story",
    caption: p.caption,
    media: p.media,
    options: {},
    status: "scheduled",
    scheduled_at: p.scheduled_at,
    bureau: p.bureau,
    created_by: p.created_by,
    batch_id: batchId,
    group_id: p.group_id,
    title: p.title,
    file_hash: p.file_hash,
    duration_s: p.duration_s,
  }));
  for (let i = 0; i < add.length; i += 200) {
    const w = await db.from("social_posts").insert(add.slice(i, i + 200));
    check(w.error, "No se pudieron guardar las historias");
  }
  return { added: add.length, tooLong: reels.length - fit.length };
}
