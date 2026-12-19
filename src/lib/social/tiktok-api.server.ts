// Llamadas a la API v2 de TikTok (Login Kit, Content Posting API y Display API).
import { safeError, tiktokPublicId } from "./core";

const API = "https://open.tiktokapis.com/v2";
export const TIKTOK_SCOPES = [
  "user.info.basic",
  "user.info.profile",
  "user.info.stats",
  "video.list",
  "video.publish",
  "video.upload",
];

export class TikTokError extends Error {
  constructor(
    message: string,
    public code?: string,
  ) {
    super(message);
  }
  get expired() {
    return this.code === "access_token_invalid" || this.code === "scope_not_authorized";
  }
}

async function credentials() {
  const { requireCredentials } = await import("./credentials.server");
  const c = await requireCredentials("tiktok");
  return { key: c.id, secret: c.secret };
}

async function parse(res: Response) {
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* no JSON */
  }
  const code = json?.error?.code;
  if (!res.ok || (code && code !== "ok")) {
    throw new TikTokError(
      safeError(
        json?.error?.message || json?.error_description || `TikTok respondió ${res.status}`,
      ),
      code || json?.error,
    );
  }
  return { json, text };
}

async function call(path: string, token: string, body?: unknown) {
  return parse(
    await fetch(`${API}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json; charset=UTF-8" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    }),
  );
}

// ── OAuth ────────────────────────────────────────────────────────────────────

export async function tiktokAuthorizeUrl(state: string, redirectUri: string) {
  const { key } = await credentials();
  const qs = new URLSearchParams({
    client_key: key,
    scope: TIKTOK_SCOPES.join(","),
    response_type: "code",
    redirect_uri: redirectUri,
    state,
    disable_auto_auth: "1",
  });
  return `https://www.tiktok.com/v2/auth/authorize/?${qs}`;
}

async function tokenRequest(fields: Record<string, string>) {
  const { key, secret } = await credentials();
  const res = await fetch(`${API}/oauth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache" },
    body: new URLSearchParams({ client_key: key, client_secret: secret, ...fields }),
  });
  const json: any = await res.json().catch(() => null);
  if (!res.ok || !json?.access_token)
    throw new TikTokError(
      safeError(json?.error_description || json?.message || "TikTok no entregó el token"),
      json?.error,
    );
  return {
    token: json.access_token as string,
    refresh: json.refresh_token as string,
    expiresIn: Number(json.expires_in) || 86400,
    refreshExpiresIn: Number(json.refresh_expires_in) || 31_536_000,
    openId: String(json.open_id ?? ""),
    scopes: String(json.scope ?? "")
      .split(",")
      .filter(Boolean),
  };
}

export const tiktokExchangeCode = (code: string, redirectUri: string) =>
  tokenRequest({
    code: decodeURIComponent(code),
    grant_type: "authorization_code",
    redirect_uri: redirectUri,
  });

export const tiktokRefresh = (refresh: string) =>
  tokenRequest({ grant_type: "refresh_token", refresh_token: refresh });

export async function tiktokRevoke(token: string) {
  const { key, secret } = await credentials();
  await fetch(`${API}/oauth/revoke/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_key: key, client_secret: secret, token }),
  }).catch(() => null);
}

// ── Perfil y métricas ────────────────────────────────────────────────────────

export async function tiktokUser(token: string) {
  const fields = [
    "open_id",
    "avatar_url",
    "display_name",
    "username",
    "profile_deep_link",
    "follower_count",
    "following_count",
    "likes_count",
    "video_count",
  ].join(",");
  const { json } = await call(`/user/info/?fields=${fields}`, token);
  const u = json?.data?.user ?? {};
  return {
    id: String(u.open_id ?? ""),
    username: (u.username as string) || null,
    name: (u.display_name as string) || null,
    avatar: (u.avatar_url as string) || null,
    link: (u.profile_deep_link as string) || null,
    followers: typeof u.follower_count === "number" ? u.follower_count : null,
    following: typeof u.following_count === "number" ? u.following_count : null,
    likes: typeof u.likes_count === "number" ? u.likes_count : null,
    videos: typeof u.video_count === "number" ? u.video_count : null,
  };
}

const VIDEO_FIELDS =
  "id,title,video_description,create_time,cover_image_url,share_url,duration,view_count,like_count,comment_count,share_count";

export async function tiktokVideos(token: string, cursor?: number, max = 20) {
  const { json } = await call(`/video/list/?fields=${VIDEO_FIELDS}`, token, {
    max_count: Math.min(max, 20),
    ...(cursor ? { cursor } : {}),
  });
  return {
    items: (json?.data?.videos ?? []) as any[],
    cursor: (json?.data?.cursor as number) ?? null,
    more: !!json?.data?.has_more,
  };
}

/** Cifras actuales de vídeos concretos (máximo 20 por llamada). */
export async function tiktokQueryVideos(token: string, ids: string[]) {
  if (!ids.length) return [] as any[];
  const { json } = await call(`/video/query/?fields=${VIDEO_FIELDS}`, token, {
    filters: { video_ids: ids.slice(0, 20) },
  });
  return (json?.data?.videos ?? []) as any[];
}

// ── Publicación ──────────────────────────────────────────────────────────────

export type CreatorInfo = {
  avatar: string | null;
  username: string | null;
  nickname: string | null;
  privacyOptions: string[];
  commentDisabled: boolean;
  duetDisabled: boolean;
  stitchDisabled: boolean;
  maxDurationSec: number | null;
};

/** Debe consultarse antes de cada publicación (pautas de TikTok). */
export async function tiktokCreatorInfo(token: string): Promise<CreatorInfo> {
  const { json } = await call("/post/publish/creator_info/query/", token, {});
  const d = json?.data ?? {};
  return {
    avatar: d.creator_avatar_url ?? null,
    username: d.creator_username ?? null,
    nickname: d.creator_nickname ?? null,
    privacyOptions: Array.isArray(d.privacy_level_options) ? d.privacy_level_options : [],
    commentDisabled: !!d.comment_disabled,
    duetDisabled: !!d.duet_disabled,
    stitchDisabled: !!d.stitch_disabled,
    maxDurationSec:
      typeof d.max_video_post_duration_sec === "number" ? d.max_video_post_duration_sec : null,
  };
}

export async function tiktokInitVideo(
  token: string,
  inbox: boolean,
  postInfo: Record<string, unknown>,
  source: { size: number; chunkSize: number; total: number },
) {
  const { json } = await call(
    inbox ? "/post/publish/inbox/video/init/" : "/post/publish/video/init/",
    token,
    {
      ...(inbox ? {} : { post_info: postInfo }),
      source_info: {
        source: "FILE_UPLOAD",
        video_size: source.size,
        chunk_size: source.chunkSize,
        total_chunk_count: source.total,
      },
    },
  );
  const publishId = json?.data?.publish_id,
    uploadUrl = json?.data?.upload_url;
  if (!publishId || !uploadUrl) throw new TikTokError("TikTok no devolvió la dirección de subida");
  return { publishId: String(publishId), uploadUrl: String(uploadUrl) };
}

export async function tiktokInitPhotos(token: string, body: Record<string, unknown>) {
  const { json } = await call("/post/publish/content/init/", token, body);
  if (!json?.data?.publish_id) throw new TikTokError("TikTok no aceptó las fotos");
  return String(json.data.publish_id);
}

export async function tiktokUploadChunk(
  uploadUrl: string,
  bytes: Uint8Array,
  start: number,
  end: number,
  size: number,
  type: string,
) {
  if (!uploadUrl.startsWith("https://")) throw Error("Dirección de subida inválida");
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": type,
        "Content-Length": String(bytes.length),
        "Content-Range": `bytes ${start}-${end}/${size}`,
      },
      body: bytes as unknown as BodyInit,
    });
    await res.body?.cancel();
    if ([200, 201, 206].includes(res.status)) return;
    if ((res.status >= 500 || res.status === 429) && attempt < 2) {
      await new Promise((r) => setTimeout(r, 3000));
      continue;
    }
    throw new TikTokError(`TikTok rechazó el fragmento (${res.status})`);
  }
}

/** PROCESSING_UPLOAD, PROCESSING_DOWNLOAD, SEND_TO_USER_INBOX, PUBLISH_COMPLETE o FAILED. */
export async function tiktokPublishStatus(token: string, publishId: string) {
  const { json, text } = await call("/post/publish/status/fetch/", token, {
    publish_id: publishId,
  });
  return {
    status: String(json?.data?.status ?? "UNKNOWN"),
    reason: (json?.data?.fail_reason as string) || null,
    postId: tiktokPublicId(text),
  };
}

export async function tiktokShareUrl(token: string, videoId: string) {
  try {
    const { json } = await call("/video/query/?fields=id,share_url", token, {
      filters: { video_ids: [videoId] },
    });
    return (json?.data?.videos?.[0]?.share_url as string) || null;
  } catch {
    return null;
  }
}
