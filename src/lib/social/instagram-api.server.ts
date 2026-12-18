// Llamadas a la API de Instagram con inicio de sesión de Instagram
// (graph.instagram.com, tokens IGAA). Nunca se registran respuestas de Meta,
// porque pueden repetir parámetros de la petición.
import { safeError } from "./core";

export const IG_GRAPH = "https://graph.instagram.com/v23.0";
export const IG_SCOPES = [
  "instagram_business_basic",
  "instagram_business_content_publish",
  "instagram_business_manage_insights",
  "instagram_business_manage_comments",
];

export class IgError extends Error {
  constructor(
    message: string,
    public code?: number,
    public subcode?: number,
  ) {
    super(message);
  }
  /** Token caducado o revocado: hay que volver a conectar la cuenta. */
  get expired() {
    return this.code === 190;
  }
  /** Contenedor todavía en proceso. */
  get notReady() {
    return this.code === 9007 || this.subcode === 2207027 || /not ready/i.test(this.message);
  }
}

async function parse(res: Response) {
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* respuesta no JSON */
  }
  if (!res.ok || json?.error) {
    const e = json?.error ?? {};
    const msg = e.error_user_msg || e.message || `Instagram respondió ${res.status}`;
    throw new IgError(safeError(msg), e.code, e.error_subcode);
  }
  return json;
}

export async function igGet(
  path: string,
  token: string,
  params: Record<string, string | number> = {},
) {
  const qs = new URLSearchParams({
    ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
    access_token: token,
  });
  const sep = path.includes("?") ? "&" : "?";
  return parse(
    await fetch(`${IG_GRAPH}/${path}${sep}${qs}`, { signal: AbortSignal.timeout(15000) }),
  );
}

export async function igPost(path: string, token: string, body: Record<string, unknown>) {
  const form = new URLSearchParams();
  for (const [k, v] of Object.entries(body)) {
    if (v === undefined || v === null) continue;
    form.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
  }
  form.set("access_token", token);
  return parse(
    await fetch(`${IG_GRAPH}/${path}`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: form,
      signal: AbortSignal.timeout(30000),
    }),
  );
}

// ── OAuth ────────────────────────────────────────────────────────────────────

export function igAuthorizeUrl(state: string, redirectUri: string) {
  const appId = process.env.INSTAGRAM_APP_ID;
  if (!appId) throw Error("Falta INSTAGRAM_APP_ID en los secretos del proyecto");
  const qs = new URLSearchParams({
    enable_fb_login: "0",
    force_authentication: "1",
    client_id: appId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: IG_SCOPES.join(","),
    state,
  });
  return `https://www.instagram.com/oauth/authorize?${qs}`;
}

/** Cambia el código por un token de 60 días y devuelve el perfil. */
export async function igExchangeCode(code: string, redirectUri: string) {
  const appId = process.env.INSTAGRAM_APP_ID,
    secret = process.env.INSTAGRAM_APP_SECRET;
  if (!appId || !secret) throw Error("Faltan INSTAGRAM_APP_ID o INSTAGRAM_APP_SECRET");
  const form = new FormData();
  form.set("client_id", appId);
  form.set("client_secret", secret);
  form.set("grant_type", "authorization_code");
  form.set("redirect_uri", redirectUri);
  form.set("code", code.replace(/#_$/, ""));
  const short = await fetch("https://api.instagram.com/oauth/access_token", {
    method: "POST",
    body: form,
  });
  const shortJson: any = await short.json().catch(() => null);
  if (!short.ok || !shortJson?.access_token)
    throw Error(
      safeError(shortJson?.error_message || "Instagram no aceptó el código de autorización"),
    );
  const granted: string[] = Array.isArray(shortJson.permissions)
    ? shortJson.permissions
    : typeof shortJson.permissions === "string"
      ? shortJson.permissions.split(",")
      : [];

  const qs = new URLSearchParams({
    grant_type: "ig_exchange_token",
    client_secret: secret,
    access_token: shortJson.access_token,
  });
  const long = await parse(await fetch(`https://graph.instagram.com/access_token?${qs}`));
  if (!long?.access_token) throw Error("Instagram no devolvió el token de larga duración");
  const profile = await igProfile(long.access_token);
  return {
    token: long.access_token as string,
    expiresIn: Number(long.expires_in) || 5_184_000,
    scopes: granted,
    profile,
  };
}

export async function igProfile(token: string) {
  const me = await igGet("me", token, {
    fields:
      "user_id,username,name,profile_picture_url,followers_count,follows_count,media_count,account_type",
  });
  return {
    id: String(me.user_id ?? me.id),
    username: me.username as string,
    name: (me.name as string) || null,
    avatar: (me.profile_picture_url as string) || null,
    followers: typeof me.followers_count === "number" ? me.followers_count : null,
    follows: typeof me.follows_count === "number" ? me.follows_count : null,
    media: typeof me.media_count === "number" ? me.media_count : null,
    accountType: (me.account_type as string) || null,
  };
}

// ── Publicación ──────────────────────────────────────────────────────────────

export async function igCreateContainer(token: string, body: Record<string, unknown>) {
  const json = await igPost("me/media", token, body);
  if (!json?.id) throw new IgError("Instagram no devolvió el contenedor");
  return String(json.id);
}

/** FINISHED, IN_PROGRESS, ERROR, EXPIRED o PUBLISHED. */
export async function igContainerStatus(token: string, id: string) {
  const json = await igGet(encodeURIComponent(id), token, { fields: "status_code,status" });
  return {
    code: String(json.status_code ?? "UNKNOWN"),
    detail: typeof json.status === "string" ? json.status : null,
  };
}

export async function igPublishContainer(token: string, id: string) {
  const json = await igPost("me/media_publish", token, { creation_id: id });
  if (!json?.id) throw new IgError("Instagram no devolvió la publicación");
  return String(json.id);
}

export async function igPermalink(token: string, mediaId: string) {
  try {
    const json = await igGet(encodeURIComponent(mediaId), token, { fields: "permalink" });
    return typeof json.permalink === "string" ? json.permalink : null;
  } catch {
    return null;
  }
}

/** Publicaciones usadas en las últimas 24 h y el límite de la cuenta. */
export async function igPublishingLimit(token: string) {
  try {
    const json = await igGet("me/content_publishing_limit", token, {
      fields: "quota_usage,config",
    });
    const row = json?.data?.[0] ?? {};
    return {
      used: typeof row.quota_usage === "number" ? row.quota_usage : null,
      total: typeof row.config?.quota_total === "number" ? row.config.quota_total : null,
    };
  } catch {
    return { used: null, total: null };
  }
}

// ── Lectura y métricas ───────────────────────────────────────────────────────

const MEDIA_FIELDS =
  "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count";

export async function igRecentMedia(token: string, limit = 24, after?: string) {
  const json = await igGet("me/media", token, {
    fields: MEDIA_FIELDS,
    limit,
    ...(after ? { after } : {}),
  });
  return {
    items: (json?.data ?? []) as any[],
    next: (json?.paging?.cursors?.after as string) || null,
  };
}

export async function igStories(token: string) {
  try {
    const json = await igGet("me/stories", token, { fields: MEDIA_FIELDS });
    return (json?.data ?? []) as any[];
  } catch {
    return [];
  }
}

export async function igInsights(token: string, mediaId: string, metrics: string) {
  return igGet(`${encodeURIComponent(mediaId)}/insights`, token, { metric: metrics });
}

/** Métricas de la cuenta de los últimos `days` días (máximo 30). */
export async function igAccountInsights(
  token: string,
  accountId: string,
  days = 28,
  now = Date.now(),
) {
  const until = Math.floor(now / 1000);
  const since = until - Math.min(days, 30) * 86400;
  const id = encodeURIComponent(accountId);
  const [series, totals, followers] = await Promise.allSettled([
    igGet(`${id}/insights`, token, { metric: "reach", period: "day", since, until }),
    igGet(`${id}/insights`, token, {
      metric:
        "views,reach,accounts_engaged,total_interactions,likes,comments,shares,saves,replies,profile_links_taps",
      metric_type: "total_value",
      period: "day",
      since,
      until,
    }),
    // follower_count solo existe con 100 seguidores o más y para los últimos 30 días.
    igGet(`${id}/insights`, token, { metric: "follower_count", period: "day", since, until }),
  ]);
  return {
    series: series.status === "fulfilled" ? series.value : null,
    totals: totals.status === "fulfilled" ? totals.value : null,
    followers: followers.status === "fulfilled" ? followers.value : null,
    errors: [series, totals, followers]
      .filter((r) => r.status === "rejected")
      .map((r: any) => safeError(r.reason)),
  };
}

export async function igRefreshToken(token: string) {
  const qs = new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token });
  const json = await parse(await fetch(`https://graph.instagram.com/refresh_access_token?${qs}`));
  if (!json?.access_token) throw Error("Instagram no renovó el token");
  return { token: json.access_token as string, expiresIn: Number(json.expires_in) || 5_184_000 };
}
