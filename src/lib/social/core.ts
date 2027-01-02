// ─────────────────────────────────────────────────────────────────────────────
// Reglas puras del centro de redes (sin red ni base de datos) para poder
// probarlas: validación de publicaciones, cuerpos de las APIs y métricas.
// ─────────────────────────────────────────────────────────────────────────────

export type Platform = "instagram" | "tiktok";
export type Kind = "reel" | "story" | "image" | "carousel" | "tiktok_video" | "tiktok_photo";
export type MediaType = "video" | "image";
export type MediaRef = {
  bucket: "social-media" | "dispatch-media";
  path: string;
  type: MediaType;
  size?: number;
};

export const KINDS: Record<Kind, { platform: Platform; label: string }> = {
  reel: { platform: "instagram", label: "Reel" },
  story: { platform: "instagram", label: "Historia" },
  image: { platform: "instagram", label: "Foto en el feed" },
  carousel: { platform: "instagram", label: "Carrusel" },
  tiktok_video: { platform: "tiktok", label: "Vídeo de TikTok" },
  tiktok_photo: { platform: "tiktok", label: "Fotos de TikTok" },
};

export const IG_CAPTION_MAX = 2200;
export const IG_HASHTAGS_MAX = 30;
export const TIKTOK_TITLE_MAX = 2200;
export const TIKTOK_PHOTO_TITLE_MAX = 90;
export const TIKTOK_PHOTO_DESCRIPTION_MAX = 4000;

export type IgOptions = {
  shareToFeed?: boolean;
  thumbOffsetMs?: number;
  collaborators?: string[];
  altText?: string;
};

export type TikTokPrivacy =
  | "PUBLIC_TO_EVERYONE"
  | "MUTUAL_FOLLOW_FRIENDS"
  | "FOLLOWER_OF_CREATOR"
  | "SELF_ONLY";

export type TikTokOptions = {
  mode?: "direct" | "inbox";
  privacy?: TikTokPrivacy;
  allowComment?: boolean;
  allowDuet?: boolean;
  allowStitch?: boolean;
  /** Promociona a DelDeporte ("Tu marca"): TikTok la etiqueta como contenido promocional. */
  brandOrganic?: boolean;
  /** Contenido pagado por un tercero ("Contenido de marca"). No admite privacidad "solo yo". */
  brandedContent?: boolean;
  aiGenerated?: boolean;
  coverMs?: number;
  photoTitle?: string;
  autoMusic?: boolean;
};

export type Draft = {
  kind: Kind;
  caption: string;
  media: MediaRef[];
  options: IgOptions & TikTokOptions;
};

const hashtags = (text: string) => (text.match(/#[\p{L}\p{N}_]+/gu) ?? []).length;

/** Devuelve la lista de problemas que impiden publicar (vacía si todo está bien). */
export function validateDraft(d: Draft): string[] {
  const errors: string[] = [];
  const videos = d.media.filter((m) => m.type === "video").length;
  const images = d.media.length - videos;
  const ig = KINDS[d.kind]?.platform === "instagram";
  if (!KINDS[d.kind]) return ["Tipo de publicación desconocido"];

  if (ig) {
    if (d.caption.length > IG_CAPTION_MAX)
      errors.push(`El texto supera ${IG_CAPTION_MAX} caracteres`);
    if (hashtags(d.caption) > IG_HASHTAGS_MAX)
      errors.push(`Instagram admite como máximo ${IG_HASHTAGS_MAX} hashtags`);
    if ((d.options.collaborators?.length ?? 0) > 3) errors.push("Como máximo 3 colaboradores");
  }

  switch (d.kind) {
    case "reel":
    case "tiktok_video":
      if (d.media.length !== 1 || videos !== 1) errors.push("Sube exactamente un vídeo");
      break;
    case "story":
      if (d.media.length !== 1) errors.push("Una historia lleva un solo vídeo o una sola foto");
      break;
    case "image":
      if (d.media.length !== 1 || images !== 1) errors.push("Sube exactamente una foto");
      break;
    case "carousel":
      if (d.media.length < 2 || d.media.length > 10)
        errors.push("Un carrusel lleva entre 2 y 10 archivos");
      break;
    case "tiktok_photo":
      if (images < 1 || videos > 0 || d.media.length > 35)
        errors.push("Sube entre 1 y 35 fotos (sin vídeos)");
      break;
  }

  if (ig && d.media.some((m) => m.type === "image" && !/\.jpe?g$/i.test(m.path)))
    errors.push("Instagram solo acepta fotos JPEG");

  if (!ig) {
    const t = d.options;
    if (d.kind === "tiktok_video" && d.caption.length > TIKTOK_TITLE_MAX)
      errors.push(`El texto supera ${TIKTOK_TITLE_MAX} caracteres`);
    if (d.kind === "tiktok_photo") {
      if ((t.photoTitle ?? "").length > TIKTOK_PHOTO_TITLE_MAX)
        errors.push(`El título de las fotos admite ${TIKTOK_PHOTO_TITLE_MAX} caracteres`);
      if (d.caption.length > TIKTOK_PHOTO_DESCRIPTION_MAX)
        errors.push(`La descripción supera ${TIKTOK_PHOTO_DESCRIPTION_MAX} caracteres`);
    }
    if (t.mode !== "inbox") {
      // Pautas de TikTok: la privacidad la elige la persona, sin valor por defecto.
      if (!t.privacy) errors.push("Elige quién puede ver la publicación en TikTok");
      if (t.brandedContent && t.privacy === "SELF_ONLY")
        errors.push("El contenido de marca no puede publicarse como «Solo yo»");
    }
  }
  return errors;
}

// ── Instagram ────────────────────────────────────────────────────────────────

/** Cuerpo del contenedor de un archivo suelto (reel, historia o foto). */
export function igSingleBody(
  kind: Kind,
  url: string,
  type: MediaType,
  caption: string,
  o: IgOptions,
) {
  const body: Record<string, unknown> = {};
  if (kind === "story") {
    body.media_type = "STORIES";
    body[type === "video" ? "video_url" : "image_url"] = url;
    return body;
  }
  if (kind === "reel") {
    Object.assign(body, { media_type: "REELS", video_url: url, caption });
    body.share_to_feed = o.shareToFeed !== false;
    if (o.thumbOffsetMs != null && o.thumbOffsetMs >= 0)
      body.thumb_offset = Math.round(o.thumbOffsetMs);
  } else {
    Object.assign(body, { image_url: url, caption });
    if (o.altText?.trim()) body.alt_text = o.altText.trim().slice(0, 1000);
  }
  const collaborators = cleanHandles(o.collaborators);
  if (collaborators.length) body.collaborators = collaborators;
  return body;
}

export function igCarouselItem(url: string, type: MediaType) {
  return type === "video"
    ? { media_type: "VIDEO", video_url: url, is_carousel_item: true }
    : { image_url: url, is_carousel_item: true };
}

export function igCarouselBody(children: string[], caption: string, o: IgOptions) {
  const body: Record<string, unknown> = {
    media_type: "CAROUSEL",
    children: children.join(","),
    caption,
  };
  const collaborators = cleanHandles(o.collaborators);
  if (collaborators.length) body.collaborators = collaborators;
  return body;
}

export function cleanHandles(list?: string[]) {
  return (list ?? [])
    .map((h) => h.trim().replace(/^@+/, ""))
    .filter((h) => /^[A-Za-z0-9._]{1,30}$/.test(h))
    .slice(0, 3);
}

/** Corresponsal que firma los vídeos de la carga masiva: se menciona y se invita como colaborador. */
export const STUDIO_CREDIT = "elkelbys";

/**
 * Reels de la carga masiva: el texto menciona a @elkelbys y su cuenta recibe la invitación
 * de colaboración (Instagram admite hasta 3 colaboradores). Historias y otras redes no cambian.
 */
export function withStudioCredit<T extends { collaborators?: string[] }>(kind: Kind, caption: string, options: T) {
  if (kind !== "reel") return { caption, options };
  const tag = `@${STUDIO_CREDIT}`;
  const text = new RegExp(`@${STUDIO_CREDIT}\\b`, "i").test(caption) ? caption : `${caption.trimEnd()}\n\n🎥 ${tag}`;
  const list = cleanHandles([STUDIO_CREDIT, ...(options.collaborators ?? []).filter((h) => h.replace(/^@+/, "").toLowerCase() !== STUDIO_CREDIT)]);
  return { caption: text, options: { ...options, collaborators: list } };
}

/** Métricas que Instagram admite por tipo de publicación (pedir una no válida rompe la petición). */
export function igMediaMetrics(productType?: string | null) {
  if (productType === "REELS")
    return [
      "views,reach,saved,likes,comments,shares",
      "total_interactions,ig_reels_avg_watch_time,ig_reels_video_view_total_time",
    ];
  if (productType === "STORY")
    return ["views,reach,shares", "replies,total_interactions,follows,profile_visits,navigation"];
  return ["views,reach,saved,likes,comments,shares", "total_interactions,follows,profile_visits"];
}

/** Convierte la respuesta de /insights en { métrica: número }. */
export function parseMetricList(json: any): Record<string, number> {
  const out: Record<string, number> = {};
  for (const m of Array.isArray(json?.data) ? json.data : []) {
    if (typeof m?.name !== "string") continue;
    const total = m.total_value?.value;
    const value = Array.isArray(m.values) ? m.values[m.values.length - 1]?.value : undefined;
    const n = typeof total === "number" ? total : typeof value === "number" ? value : null;
    if (n != null) out[m.name] = n;
  }
  return out;
}

/** Serie diaria (fecha → valor) de una métrica de cuenta en time_series. */
export function parseSeries(json: any, name: string): { day: string; value: number }[] {
  const m = (Array.isArray(json?.data) ? json.data : []).find((x: any) => x?.name === name);
  return (Array.isArray(m?.values) ? m.values : [])
    .filter((v: any) => typeof v?.value === "number" && typeof v?.end_time === "string")
    .map((v: any) => ({ day: v.end_time.slice(0, 10), value: v.value }));
}

// ── TikTok ───────────────────────────────────────────────────────────────────

/** Fragmentos para FILE_UPLOAD: de 5 a 64 MB; el último lleva el resto. */
export const TIKTOK_CHUNK = 10 * 1024 * 1024;
export const TIKTOK_SINGLE_MAX = 20 * 1024 * 1024;

export function tiktokChunkPlan(size: number) {
  if (!Number.isSafeInteger(size) || size < 1) throw RangeError("size");
  if (size <= TIKTOK_SINGLE_MAX) return { chunkSize: size, total: 1 };
  return { chunkSize: TIKTOK_CHUNK, total: Math.floor(size / TIKTOK_CHUNK) };
}

export function tiktokChunkRange(size: number, index: number) {
  const { chunkSize, total } = tiktokChunkPlan(size);
  if (index < 0 || index >= total) throw RangeError("chunk");
  const start = index * chunkSize;
  const end = index === total - 1 ? size - 1 : start + chunkSize - 1;
  return { start, end };
}

export function tiktokVideoPostInfo(caption: string, o: TikTokOptions) {
  const info: Record<string, unknown> = {
    title: caption,
    privacy_level: o.privacy,
    disable_comment: !o.allowComment,
    disable_duet: !o.allowDuet,
    disable_stitch: !o.allowStitch,
    brand_content_toggle: !!o.brandedContent,
    brand_organic_toggle: !!o.brandOrganic,
    is_aigc: !!o.aiGenerated,
  };
  if (o.coverMs != null && o.coverMs >= 0) info.video_cover_timestamp_ms = Math.round(o.coverMs);
  return info;
}

export function tiktokPhotoBody(urls: string[], caption: string, o: TikTokOptions) {
  const direct = o.mode !== "inbox";
  const post_info: Record<string, unknown> = {
    title: (o.photoTitle ?? "").slice(0, TIKTOK_PHOTO_TITLE_MAX),
    description: caption,
  };
  if (direct)
    Object.assign(post_info, {
      privacy_level: o.privacy,
      disable_comment: !o.allowComment,
      auto_add_music: !!o.autoMusic,
      brand_content_toggle: !!o.brandedContent,
      brand_organic_toggle: !!o.brandOrganic,
    });
  return {
    post_info,
    source_info: { source: "PULL_FROM_URL", photo_cover_index: 0, photo_images: urls },
    post_mode: direct ? "DIRECT_POST" : "MEDIA_UPLOAD",
    media_type: "PHOTO",
  };
}

/** TikTok devuelve publicaly_available_post_id como int64: se lee del texto para no perder precisión. */
export function tiktokPublicId(raw: string): string | null {
  return raw.match(/"publicaly_available_post_id"\s*:\s*\[\s*"?(\d+)/)?.[1] ?? null;
}

/** Etiqueta que TikTok exige mostrar según la divulgación comercial. */
export function tiktokCommercialLabel(o: TikTokOptions) {
  if (o.brandedContent) return "Se etiquetará como «Colaboración pagada».";
  if (o.brandOrganic) return "Se etiquetará como «Contenido promocional».";
  return null;
}

/** Texto de consentimiento que TikTok pide mostrar antes de publicar. */
export function tiktokConsentText(o: TikTokOptions) {
  return o.brandedContent
    ? "Al publicar, aceptas la Política de contenido de marca y la Confirmación de uso de música de TikTok."
    : "Al publicar, aceptas la Confirmación de uso de música de TikTok.";
}

// ── Comunes ──────────────────────────────────────────────────────────────────

export const STATS_TTL_MS = 10 * 60 * 1000;
export const isStale = (fetchedAt: string | null | undefined, now = Date.now()) =>
  !fetchedAt || now - Date.parse(fetchedAt) > STATS_TTL_MS;

/** Recorta un mensaje de error de una API externa a algo útil y sin credenciales. */
export function safeError(message: unknown) {
  const text = String((message as any)?.message ?? message ?? "Error desconocido");
  return text
    .replace(/access_token=[^&\s"]+/gi, "access_token=***")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/g, "Bearer ***")
    .slice(0, 300);
}

/** Plazo para refrescar tokens antes de que caduquen. */
export function needsRefresh(
  platform: Platform,
  expiresAt: string | null | undefined,
  now = Date.now(),
) {
  if (!expiresAt) return platform === "instagram";
  const left = Date.parse(expiresAt) - now;
  return platform === "instagram" ? left < 15 * 86_400_000 : left < 10 * 60_000;
}
