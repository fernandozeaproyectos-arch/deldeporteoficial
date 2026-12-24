// ─────────────────────────────────────────────────────────────────────────────
// Cola de publicación en redes. Cada llamada a processQueue() avanza las filas
// pendientes con pasos cortos (el servidor corre en Cloudflare Workers, con
// límites de tiempo y de subpeticiones por petición):
//   scheduled  → publishing: crea contenedores (IG) o sube fragmentos (TikTok)
//   processing → espera a que la red termine y publica
//   published / failed
// La reserva (locked_until) evita que el cron y el panel trabajen a la vez la
// misma fila; nunca se vuelve a crear una publicación ya aceptada por la red.
// ─────────────────────────────────────────────────────────────────────────────
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  igCarouselBody,
  igCarouselItem,
  igSingleBody,
  safeError,
  tiktokChunkPlan,
  tiktokChunkRange,
  tiktokPhotoBody,
  tiktokVideoPostInfo,
  type Kind,
  type MediaRef,
} from "./core";
import { instagramToken, refreshInstagramIfNeeded, tiktokToken } from "./accounts.server";
import {
  IgError,
  igContainerStatus,
  igCreateContainer,
  igPermalink,
  igPublishContainer,
} from "./instagram-api.server";
import {
  TikTokError,
  tiktokCreatorInfo,
  tiktokInitPhotos,
  tiktokInitVideo,
  tiktokPublishStatus,
  tiktokShareUrl,
  tiktokUploadChunk,
} from "./tiktok-api.server";
import { objectSize, publicFileUrl, readRange, signedUrl } from "./media.server";

const db = supabaseAdmin as any;
const LEASE_MS = 90_000;
/** Fragmentos de TikTok por llamada (10 MB cada uno). */
const CHUNKS_PER_STEP = 6;
/** Un contenedor de Instagram caduca a las 24 h; un envío a TikTok, en 1 h. */
const IG_GIVE_UP_MS = 23 * 3600_000;
const TIKTOK_GIVE_UP_MS = 2 * 3600_000;

export type PostRow = {
  id: string;
  platform: "instagram" | "tiktok";
  kind: Kind;
  caption: string;
  media: MediaRef[];
  options: Record<string, any>;
  status: string;
  scheduled_at: string;
  progress: Record<string, any>;
  external_id: string | null;
  attempts: number;
  created_at: string;
  updated_at: string;
};

class Pending extends Error {}
/** Rechazo definitivo de la red: no tiene sentido reintentar. */
class Rejected extends Error {}

async function claim(id: string, now: number) {
  const { data } = await db
    .from("social_posts")
    .update({ locked_until: new Date(now + LEASE_MS).toISOString() })
    .eq("id", id)
    .in("status", ["scheduled", "publishing", "processing"])
    // La fecha va entre comillas: contiene ":" y ".", reservados en los filtros de PostgREST.
    .or(`locked_until.is.null,locked_until.lt."${new Date(now).toISOString()}"`)
    .select("*")
    .maybeSingle();
  return (data as PostRow | null) ?? null;
}

async function save(id: string, patch: Record<string, unknown>) {
  const { error } = await db
    .from("social_posts")
    .update({ ...patch, locked_until: null, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) console.error("[social] post state not saved");
}

/** Avanza la cola. Devuelve un resumen sin datos sensibles. */
export async function processQueue(opts: { only?: string; max?: number; now?: number } = {}) {
  const now = opts.now ?? Date.now();
  await refreshInstagramIfNeeded(now).catch(() => null);
  let q = db
    .from("social_posts")
    .select("id")
    .in("status", ["scheduled", "publishing", "processing"])
    .lte("scheduled_at", new Date(now).toISOString())
    .order("scheduled_at", { ascending: true })
    .limit(opts.max ?? 5);
  if (opts.only) q = q.eq("id", opts.only);
  else {
    // Los lotes en pausa no publican (lo ya aceptado por la red sí termina su proceso).
    const paused = await db.from("social_batches").select("id").eq("paused", true).limit(200);
    const ids = (paused.data ?? []).map((r: { id: string }) => r.id);
    if (!paused.error && ids.length)
      q = q.or(`batch_id.is.null,batch_id.not.in.(${ids.join(",")}),status.neq.scheduled`);
  }
  const { data, error } = await q;
  if (error) throw Error("No se pudo leer la cola de publicaciones");
  const results: { id: string; status: string; error?: string }[] = [];
  for (const { id } of data ?? []) {
    const row = await claim(id, now);
    if (!row) continue;
    results.push(await step(row, now));
  }
  return { processed: results.length, results };
}

async function step(row: PostRow, now: number) {
  try {
    const patch =
      row.platform === "instagram" ? await stepInstagram(row, now) : await stepTikTok(row, now);
    await save(row.id, patch);
    return { id: row.id, status: String(patch.status ?? row.status) };
  } catch (e) {
    if (e instanceof Pending) {
      await save(row.id, {});
      return { id: row.id, status: row.status };
    }
    const message = safeError(e);
    const expired = (e instanceof IgError && e.expired) || (e instanceof TikTokError && e.expired);
    // Los fallos antes de que la red acepte nada se reintentan dos veces;
    // una vez aceptada, se marca como fallida para no duplicar.
    // Si la red ya aceptó algo, solo se reintenta el paso (nunca se crea de nuevo)
    // y hasta 5 veces, para errores pasajeros de red.
    const accepted = !!row.external_id || !!row.progress?.container || !!row.progress?.publishId;
    const retry = !expired && !(e instanceof Rejected) && row.attempts < (accepted ? 5 : 2);
    await save(row.id, {
      status: retry ? row.status : "failed",
      attempts: row.attempts + 1,
      error: expired
        ? "La conexión con la red caducó. Vuelve a conectar la cuenta y reintenta."
        : message,
      ...(retry ? { scheduled_at: new Date(now + 60_000 * (row.attempts + 1)).toISOString() } : {}),
    });
    return { id: row.id, status: retry ? row.status : "failed", error: message };
  }
}

// ── Instagram ────────────────────────────────────────────────────────────────

async function stepInstagram(row: PostRow, now: number): Promise<Record<string, unknown>> {
  const auth = await instagramToken();
  if (!auth) throw Error("Instagram no está conectado");
  const { token } = auth;
  const p = { ...row.progress };

  if (row.status === "scheduled" || row.status === "publishing") {
    if (row.kind === "carousel") {
      p.children = Array.isArray(p.children) ? p.children : [];
      // Como mucho 4 archivos por paso, para no agotar el tiempo de la petición.
      const end = Math.min(row.media.length, p.children.length + 4);
      for (let i = p.children.length; i < end; i++) {
        const m = row.media[i];
        p.children.push(await igCreateContainer(token, igCarouselItem(await signedUrl(m), m.type)));
      }
      if (p.children.length < row.media.length)
        return { status: "publishing", progress: p, error: null };
      return {
        status: "processing",
        progress: { ...p, stage: "children", started: now },
        error: null,
      };
    }
    const m = row.media[0];
    const container = await igCreateContainer(
      token,
      igSingleBody(row.kind, await signedUrl(m), m.type, row.caption, row.options),
    );
    return {
      status: "processing",
      external_id: container,
      progress: { ...p, container, started: now },
      error: null,
    };
  }

  // processing
  if (now - Number(p.started ?? now) > IG_GIVE_UP_MS)
    throw new Rejected("Instagram no terminó de procesar el archivo a tiempo");

  if (row.kind === "carousel" && p.stage === "children") {
    for (const child of p.children as string[]) {
      const s = await igContainerStatus(token, child);
      if (s.code === "ERROR" || s.code === "EXPIRED")
        throw new Rejected(`Instagram rechazó un archivo del carrusel (${s.detail ?? s.code})`);
      if (s.code !== "FINISHED") throw new Pending();
    }
    const container = await igCreateContainer(
      token,
      igCarouselBody(p.children, row.caption, row.options),
    );
    return {
      status: "processing",
      external_id: container,
      progress: { ...p, stage: "carousel", container },
      error: null,
    };
  }

  const container = String(p.container ?? row.external_id);
  const s = await igContainerStatus(token, container);
  if (s.code === "ERROR" || s.code === "EXPIRED")
    throw new Rejected(`Instagram no pudo procesar el archivo (${s.detail ?? s.code})`);
  if (s.code === "IN_PROGRESS") throw new Pending();
  let mediaId = p.mediaId as string | undefined;
  if (!mediaId && s.code !== "PUBLISHED") {
    try {
      mediaId = await igPublishContainer(token, container);
    } catch (e) {
      if (e instanceof IgError && e.notReady) throw new Pending();
      throw e;
    }
  }
  const permalink = mediaId ? await igPermalink(token, mediaId) : null;
  return {
    status: "published",
    media_id: mediaId ?? null,
    permalink,
    published_at: new Date(now).toISOString(),
    progress: { ...p, mediaId },
    error: null,
  };
}

// ── TikTok ───────────────────────────────────────────────────────────────────

async function stepTikTok(row: PostRow, now: number): Promise<Record<string, unknown>> {
  const auth = await tiktokToken();
  if (!auth) throw Error("TikTok no está conectado");
  const { token } = auth;
  const p = { ...row.progress };
  const inbox = row.options.mode === "inbox";

  if (row.status === "scheduled") {
    if (!inbox) {
      // Pautas de TikTok: comprobar la cuenta y sus opciones justo antes de publicar.
      const info = await tiktokCreatorInfo(token);
      if (
        row.options.privacy &&
        info.privacyOptions.length &&
        !info.privacyOptions.includes(row.options.privacy)
      )
        throw new Rejected("La privacidad elegida ya no está disponible en la cuenta de TikTok");
    }
    if (row.kind === "tiktok_photo") {
      const urls = await Promise.all(row.media.map((m) => publicFileUrl(m)));
      const publishId = await tiktokInitPhotos(
        token,
        tiktokPhotoBody(urls, row.caption, row.options),
      );
      return {
        status: "processing",
        external_id: publishId,
        progress: { publishId, started: now },
        error: null,
      };
    }
    const m = row.media[0];
    const size = await objectSize(m);
    const plan = tiktokChunkPlan(size);
    const init = await tiktokInitVideo(
      token,
      inbox,
      tiktokVideoPostInfo(row.caption, row.options),
      {
        size,
        chunkSize: plan.chunkSize,
        total: plan.total,
      },
    );
    return {
      status: "publishing",
      external_id: init.publishId,
      progress: {
        publishId: init.publishId,
        uploadUrl: init.uploadUrl,
        size,
        next: 0,
        total: plan.total,
        started: now,
      },
      error: null,
    };
  }

  if (now - Number(p.started ?? now) > TIKTOK_GIVE_UP_MS)
    throw new Rejected("TikTok no terminó la subida a tiempo");

  if (row.status === "publishing") {
    const m = row.media[0];
    const url = await signedUrl(m, 3600);
    const type = /\.mov$/i.test(m.path) ? "video/quicktime" : "video/mp4";
    let next = Number(p.next ?? 0);
    const stop = Math.min(Number(p.total), next + CHUNKS_PER_STEP);
    for (; next < stop; next++) {
      const { start, end } = tiktokChunkRange(Number(p.size), next);
      await tiktokUploadChunk(
        String(p.uploadUrl),
        await readRange(url, start, end),
        start,
        end,
        Number(p.size),
        type,
      );
      // Se guarda el avance tras cada fragmento por si la petición se corta.
      await db
        .from("social_posts")
        .update({ progress: { ...p, next: next + 1 } })
        .eq("id", row.id);
    }
    const done = next >= Number(p.total);
    const progress: Record<string, any> = { ...p, next };
    if (done) delete progress.uploadUrl;
    return { status: done ? "processing" : "publishing", progress, error: null };
  }

  // processing
  const s = await tiktokPublishStatus(token, String(p.publishId ?? row.external_id));
  if (s.status === "FAILED")
    throw new Rejected(`TikTok rechazó la publicación (${s.reason ?? "sin motivo"})`);
  if (s.status === "SEND_TO_USER_INBOX")
    return {
      status: "published",
      published_at: new Date(now).toISOString(),
      progress: { ...p, inbox: true },
      error: null,
    };
  if (s.status !== "PUBLISH_COMPLETE") throw new Pending();
  // Las publicaciones no públicas no tienen identificador público.
  const permalink = s.postId ? await tiktokShareUrl(token, s.postId) : null;
  return {
    status: "published",
    media_id: s.postId,
    permalink,
    published_at: new Date(now).toISOString(),
    progress: p,
    error: null,
  };
}
