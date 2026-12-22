import { social } from "./dispatch-media";
import { decode as decodePng } from "fast-png";
import { encode as encodeJpeg } from "jpeg-js";
import { imageDimensions } from "./cover-image";
import { cleanPhoto, PHOTO_LIMIT } from "./private-photo.server";

type Thumbnail = { bytes: Uint8Array; source: string };
type Outcome = "stored" | "skipped" | "unavailable";

export function youtubeThumbnailSources(raw: string): string[] {
  const video = social(raw);
  if (video?.name !== "YouTube" || !video.embed) return [];
  const id = video.embed.split("/").pop();
  if (!id || !/^[\w-]{11}$/.test(id)) return [];
  // Both Shorts and regular videos use the same official image CDN.
  return ["maxresdefault", "hqdefault"].map((size) => `https://i.ytimg.com/vi/${id}/${size}.jpg`);
}

async function boundedBody(response: Response, limit: number): Promise<Buffer | null> {
  if (!response.ok || Number(response.headers.get("content-length")) > limit || !response.body) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) return null;
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  return Buffer.concat(chunks, size);
}

async function boundedJpeg(response: Response): Promise<Uint8Array | null> {
  if (!/^image\/jpeg(?:;|$)/i.test(response.headers.get("content-type") ?? "")) return null;
  const bytes = await boundedBody(response, PHOTO_LIMIT);
  if (!bytes) return null;
  const dim = imageDimensions(bytes);
  // YouTube returns a tiny generic placeholder when a resolution is unavailable.
  if (!dim || dim.type !== "jpeg" || (dim.width < 320 || dim.height < 180)) return null;
  return cleanPhoto(bytes.toString("base64"));
}

/** No API key, open image search, caller-provided image URLs or redirected requests. */
export async function downloadYoutubeThumbnail(
  raw: string,
  doFetch: typeof fetch = fetch,
): Promise<Thumbnail | null> {
  for (const source of youtubeThumbnailSources(raw)) {
    try {
      const response = await doFetch(source, {
        headers: { accept: "image/jpeg" },
        redirect: "error",
        signal: AbortSignal.timeout(3500),
      });
      const bytes = await boundedJpeg(response);
      if (bytes) return { bytes, source };
    } catch {
      // Missing HD thumbnail, invalid image or temporary provider failure.
    }
  }
  return null;
}

/** Only an official TikTok CDN host returned by the official oEmbed endpoint.
 * Do not follow redirects or accept URLs from the contributor. */
export function tiktokThumbnailUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 4096) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port ||
        !/^(?:[a-z0-9-]+\.)*(?:tiktokcdn\.com|tiktokcdn-us\.com|tiktokcdn-eu\.com)$/i.test(url.hostname)) return null;
    return url.href;
  } catch { return null; }
}

/** The provider can label valid JPEGs generically or return a PNG cover.
 * Keep the same byte/dimension limits and store only freshly encoded JPEG pixels. */
async function boundedTikTokPhoto(response: Response): Promise<Uint8Array | null> {
  const mime = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!["", "image/jpeg", "image/jpg", "image/pjpeg", "image/png", "application/octet-stream"].includes(mime)) return null;
  const bytes = await boundedBody(response, PHOTO_LIMIT);
  if (!bytes) return null;
  const dim = imageDimensions(bytes);
  if (!dim || Math.min(dim.width, dim.height) < 180 || Math.max(dim.width, dim.height) < 320 ||
      dim.width > 4096 || dim.height > 4096 || dim.width * dim.height > 4_000_000) return null;
  if (dim.type === "jpeg" && mime !== "image/png") return cleanPhoto(bytes.toString("base64"));
  if (dim.type !== "png" || !["", "image/png", "application/octet-stream"].includes(mime)) return null;
  // Only standard, non-interlaced RGB/RGBA images at 8-bit depth.
  if (bytes.length < 33 || bytes[24] !== 8 || ![2, 6].includes(bytes[25]!) || bytes[28] !== 0) return null;
  const png = decodePng(bytes);
  if (png.width !== dim.width || png.height !== dim.height || png.depth !== 8 ||
      ![3, 4].includes(png.channels) || png.data.length !== dim.width * dim.height * png.channels) return null;
  const rgba = new Uint8Array(dim.width * dim.height * 4);
  for (let i = 0, j = 0; i < png.data.length; i += png.channels, j += 4) {
    const alpha = png.channels === 4 ? png.data[i + 3]! / 255 : 1;
    for (let c = 0; c < 3; c++) rgba[j + c] = Math.round(png.data[i + c]! * alpha + 255 * (1 - alpha));
    rgba[j + 3] = 255;
  }
  const encoded = encodeJpeg({ width: dim.width, height: dim.height, data: rgba }, 88).data;
  return encoded.length <= PHOTO_LIMIT ? encoded : null;
}

export async function downloadTikTokThumbnail(
  raw: string,
  doFetch: typeof fetch = fetch,
): Promise<Thumbnail | null> {
  const media = social(raw);
  if (media?.name !== "TikTok" || media.url !== raw) return null;
  try {
    const metaUrl = "https://www.tiktok.com/oembed?url=" + encodeURIComponent(media.url);
    const response = await doFetch(metaUrl, {
      headers: { accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(3500),
    });
    if (!/^application\/json(?:;|$)/i.test(response.headers.get("content-type") ?? "")) return null;
    const body = await boundedBody(response, 64 * 1024);
    if (!body) return null;
    const meta = JSON.parse(body.toString("utf8"));
    if (meta?.provider_name !== "TikTok" || meta?.type !== "video") return null;
    const source = tiktokThumbnailUrl(meta.thumbnail_url);
    if (!source) return null;
    const picture = await doFetch(source, {
      headers: { accept: "image/jpeg, image/png" }, redirect: "error", signal: AbortSignal.timeout(3500),
    });
    const bytes = await boundedTikTokPhoto(picture);
    // The CDN URL may expire or contain a signed query; store only verified pixels
    // and provenance of the exact canonical TikTok video, never the signed URL.
    return bytes ? { bytes, source: media.url } : null;
  } catch { return null; }
}

/** Use the existing private dispatch bucket. The service-only RPC attaches the
 * file atomically only if the article still has the same video and no cover. */
export async function storeCorrespondentThumbnail(
  db: any,
  articleId: string,
  doFetch: typeof fetch = fetch,
): Promise<Outcome> {
  const { data: row, error } = await db
    .from("articles")
    .select("id,author_id,created_by,video_url,image_url,bureau_stories!inner(kind,poster,stream)")
    .eq("id", articleId)
    .eq("is_original", true)
    .eq("content_origin", "correspondent")
    .in("status", ["draft", "review", "scheduled", "published"])
    .in("article_type", ["video"])
    .maybeSingle();
  if (error) throw Error("No se pudo consultar la publicación para asignar su miniatura.");
  const story = row?.bureau_stories;
  const owner = row?.author_id ?? row?.created_by;
  if (!row || row.image_url || !owner || !story || story.poster || story.stream ||
      !["Vídeo", "Short"].includes(story.kind) || !row.video_url) return "skipped";

  const provider = social(row.video_url);
  if (!provider || !["YouTube", "TikTok"].includes(provider.name)) return "skipped";
  const thumbnail = provider.name === "TikTok"
    ? await downloadTikTokThumbnail(row.video_url, doFetch)
    : await downloadYoutubeThumbnail(row.video_url, doFetch);
  if (!thumbnail) {
    const checked = await db.rpc("attach_correspondent_thumbnail", {
      p_article: articleId, p_video: row.video_url, p_file: null, p_owner: owner, p_source: null,
    });
    if (checked.error) throw Error("No se pudo registrar el intento de miniatura.");
    return "unavailable";
  }
  const id = crypto.randomUUID();
  const path = owner + "/" + id;
  const bucket = db.storage.from("dispatch-media");
  const uploaded = await bucket.upload(path, thumbnail.bytes, {
    contentType: "image/jpeg", upsert: false,
  });
  if (uploaded.error) throw Error("No se pudo guardar la miniatura privada.");

  const result = await db.rpc("attach_correspondent_thumbnail", {
    p_article: articleId, p_video: row.video_url, p_file: id, p_owner: owner, p_source: thumbnail.source,
  });
  if (result.error) {
    // A transport error can be ambiguous: never delete a file already attached.
    const check = await db.from("dispatch_files").select("id").eq("id", id).maybeSingle();
    if (!check.error && !check.data) await bucket.remove([path]);
    throw Error("No se pudo asignar la miniatura.");
  }
  if (result.data !== true) {
    await bucket.remove([path]);
    return "skipped";
  }
  return "stored";
}

/** Bounded backfill, only published correspondent videos missing a cover. Failed
 * attempts move to the end of the queue, so unavailable videos do not block others. */
export async function recoverCorrespondentThumbnails(db: any, doFetch: typeof fetch = fetch) {
  const { data, error } = await db.from("articles")
    .select("id,video_url,bureau_stories!inner(kind,poster,stream)")
    .eq("content_origin", "correspondent")
    .eq("is_original", true)
    .eq("status", "published")
    .eq("article_type", "video")
    .not("approved_at", "is", null)
    .lte("published_at", new Date().toISOString())
    .is("image_url", null)
    .is("bureau_stories.poster", null)
    .is("bureau_stories.stream", null)
    .in("bureau_stories.kind", ["Vídeo", "Short"])
    .or("and(or(video_url.like.https://www.youtube.com/%,video_url.like.https://www.tiktok.com/@%/video/%),or(image_checked_at.is.null,image_checked_at.lt." + new Date(Date.now() - 24 * 3600_000).toISOString() + "))")
    .order("image_checked_at", { ascending: true, nullsFirst: true })
    .order("id", { ascending: true })
    .limit(6);
  if (error) throw Error("No se pudieron consultar los videos sin miniatura.");
  const results = { checked: 0, stored: 0, unavailable: 0, skipped: 0, failed: 0 };
  const rows = data ?? [];
  for (let i = 0; i < rows.length; i += 3) {
    await Promise.all(rows.slice(i, i + 3).map(async (row: { id: string; video_url: string }) => {
      results.checked++;
      try {
        const outcome = await storeCorrespondentThumbnail(db, row.id, doFetch);
        results[outcome]++;
      } catch {
        results.failed++;
      }
    }));
  }
  return results;
}
