// Página de Facebook de DelDeporte: cada reel o historia en vídeo que sale en
// Instagram desde el panel se publica también como reel o historia de la página.
// Todo vive en el servidor: app_secrets guarda la app, la página y su token, y
// facebook_posts lleva la cola. Nunca se devuelven tokens al navegador.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { safeError, type MediaRef } from "./core";
import { signedUrl } from "./media.server";

const db = supabaseAdmin as any;
const V = "v23.0";
const GRAPH = `https://graph.facebook.com/${V}`;
export const FB_SCOPES = "pages_show_list,pages_read_engagement,pages_manage_posts";

const K = {
  id: "facebook_app_id",
  secret: "facebook_app_secret",
  pages: "facebook_pages", // [{id,name,token,picture}] de la última conexión
  page: "facebook_page_id", // página elegida
  settings: "facebook_settings", // {reels,stories,since}
  state: "facebook_oauth_state:",
} as const;

type Page = { id: string; name: string; token: string; picture: string | null };
export type FbSettings = { reels: boolean; stories: boolean; since: string | null };

async function read(keys: string[]) {
  const { data } = await db.from("app_secrets").select("key,value").in("key", keys);
  return new Map<string, string>((data ?? []).map((r: any) => [r.key, r.value]));
}
async function write(rows: Record<string, string>) {
  const now = new Date().toISOString();
  const { error } = await db
    .from("app_secrets")
    .upsert(Object.entries(rows).map(([key, value]) => ({ key, value, updated_at: now })), { onConflict: "key" });
  if (error) throw Error("No se pudo guardar la configuración de Facebook");
}
async function remove(keys: string[]) {
  await db.from("app_secrets").delete().in("key", keys);
}
const json = <T>(s: string | undefined, fallback: T): T => {
  try {
    return s ? (JSON.parse(s) as T) : fallback;
  } catch {
    return fallback;
  }
};

// ── App y conexión ───────────────────────────────────────────────────────────

export async function fbApp() {
  const m = await read([K.id, K.secret]);
  return {
    id: m.get(K.id) || process.env.FACEBOOK_APP_ID || "",
    secret: m.get(K.secret) || process.env.FACEBOOK_APP_SECRET || "",
  };
}

export async function saveFbApp(id?: string, secret?: string) {
  const rows: Record<string, string> = {};
  if (id) rows[K.id] = id;
  if (secret) rows[K.secret] = secret;
  if (Object.keys(rows).length) await write(rows);
}

async function graph<T = any>(path: string, init?: RequestInit & { query?: Record<string, string> }) {
  const url = new URL(path.startsWith("http") ? path : GRAPH + path);
  for (const [k, v] of Object.entries(init?.query ?? {})) url.searchParams.set(k, v);
  const res = await fetch(url, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body?.error) throw Error(safeError(body?.error?.message || `Facebook respondió ${res.status}`));
  return body as T;
}

export async function fbAuthorizeUrl(userId: string, redirectUri: string) {
  const app = await fbApp();
  if (!app.id || !app.secret) throw Error("Faltan el ID y la clave secreta de la app de Facebook");
  const state = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");
  await write({ [K.state + state]: JSON.stringify({ userId, redirectUri, at: Date.now() }) });
  const qs = new URLSearchParams({ client_id: app.id, redirect_uri: redirectUri, state, scope: FB_SCOPES, response_type: "code" });
  return `https://www.facebook.com/${V}/dialog/oauth?${qs}`;
}

function back(request: Request, result: "ok" | "error", message?: string) {
  const url = new URL("/admin/redes", request.url);
  url.searchParams.set("conexion", "facebook");
  url.searchParams.set("resultado", result);
  if (message) url.searchParams.set("mensaje", message.slice(0, 200));
  return new Response(null, { status: 302, headers: { Location: url.toString(), "Cache-Control": "no-store" } });
}

/** Vuelta de Facebook: cambia el código por tokens de larga duración y guarda las páginas. */
export async function fbCallback(request: Request) {
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  if (!/^[0-9a-f]{48}$/.test(state)) return back(request, "error", "Estado de conexión inválido");
  const saved = json<{ userId: string; redirectUri: string; at: number } | null>((await read([K.state + state])).get(K.state + state), null);
  await remove([K.state + state]);
  if (!saved || Date.now() - saved.at > 600_000) return back(request, "error", "La conexión caducó. Vuelve a intentarlo.");
  const code = url.searchParams.get("code");
  if (!code) return back(request, "error", safeError(url.searchParams.get("error_description") || "Permiso denegado"));
  try {
    const app = await fbApp();
    const short = await graph<{ access_token: string }>("/oauth/access_token", {
      query: { client_id: app.id, client_secret: app.secret, redirect_uri: saved.redirectUri, code },
    });
    const long = await graph<{ access_token: string }>("/oauth/access_token", {
      query: { grant_type: "fb_exchange_token", client_id: app.id, client_secret: app.secret, fb_exchange_token: short.access_token },
    });
    // Los tokens de página obtenidos con un token de usuario de larga duración no caducan.
    const r = await graph<{ data: any[] }>("/me/accounts", {
      query: { fields: "id,name,access_token,picture{url}", limit: "100", access_token: long.access_token },
    });
    const pages: Page[] = (r.data ?? [])
      .filter((p) => p?.id && p?.access_token)
      .map((p) => ({ id: String(p.id), name: String(p.name ?? p.id), token: String(p.access_token), picture: p.picture?.data?.url ?? null }));
    if (!pages.length) return back(request, "error", "Tu usuario de Facebook no administra ninguna página, o no diste permiso a ninguna");
    const current = (await read([K.page])).get(K.page);
    const keep = pages.find((p) => p.id === current) ?? (pages.length === 1 ? pages[0] : null);
    const settings = await fbSettings();
    await write({
      [K.pages]: JSON.stringify(pages),
      ...(keep ? { [K.page]: keep.id } : {}),
      [K.settings]: JSON.stringify({ ...settings, since: settings.since ?? new Date().toISOString() }),
    });
    return back(request, "ok");
  } catch (e) {
    console.error("[facebook] connect failed");
    return back(request, "error", safeError(e));
  }
}

export async function fbSettings(): Promise<FbSettings> {
  return { reels: true, stories: true, since: null, ...json<Partial<FbSettings>>((await read([K.settings])).get(K.settings), {}) };
}

export async function saveFbSettings(p: { reels?: boolean; stories?: boolean }) {
  const s = await fbSettings();
  await write({ [K.settings]: JSON.stringify({ ...s, ...p }) });
}

async function pages() {
  const m = await read([K.pages, K.page]);
  const list = json<Page[]>(m.get(K.pages), []);
  return { list, page: list.find((p) => p.id === m.get(K.page)) ?? null };
}

export async function selectFbPage(id: string) {
  const { list } = await pages();
  if (!list.some((p) => p.id === id)) throw Error("Esa página no está entre las autorizadas");
  await write({ [K.page]: id });
}

export async function disconnectFb() {
  await remove([K.pages, K.page]);
}

/** Estado para el panel, sin tokens. */
export async function fbStatus() {
  const [app, { list, page }, settings] = await Promise.all([fbApp(), pages(), fbSettings()]);
  const { data: recent } = await db
    .from("facebook_posts")
    .select("id,kind,status,error,permalink,created_at,published_at,source_post")
    .order("created_at", { ascending: false })
    .limit(10);
  return {
    configured: !!app.id && !!app.secret,
    appId: app.id ? app.id.slice(0, 4) + "•".repeat(Math.max(0, Math.min(8, app.id.length - 4))) : "",
    hasSecret: !!app.secret,
    pages: list.map((p) => ({ id: p.id, name: p.name, picture: p.picture })),
    page: page ? { id: page.id, name: page.name, picture: page.picture } : null,
    settings,
    recent: recent ?? [],
  };
}

// ── Publicación ──────────────────────────────────────────────────────────────

async function upload(page: Page, edge: "video_reels" | "video_stories", media: MediaRef) {
  const start = await graph<{ video_id: string; upload_url?: string }>(`/${page.id}/${edge}`, {
    method: "POST",
    query: { upload_phase: "start", access_token: page.token },
  });
  if (!start.video_id) throw Error("Facebook no devolvió el vídeo");
  // Facebook descarga el archivo desde un enlace firmado de nuestro Storage.
  const file = await signedUrl(media, 2 * 3600);
  const res = await fetch(start.upload_url || `https://rupload.facebook.com/video-upload/${V}/${start.video_id}`, {
    method: "POST",
    headers: { Authorization: `OAuth ${page.token}`, file_url: file },
  });
  const up = await res.json().catch(() => ({}));
  if (!res.ok || up?.success === false || up?.error) throw Error(safeError(up?.error?.message || `Subida a Facebook: ${res.status}`));
  return start.video_id;
}

async function publishOne(page: Page, row: { kind: "reel" | "story"; caption: string; media: MediaRef }) {
  if (row.kind === "reel") {
    const videoId = await upload(page, "video_reels", row.media);
    const done = await graph<{ success?: boolean; post_id?: string }>(`/${page.id}/video_reels`, {
      method: "POST",
      query: { upload_phase: "finish", video_id: videoId, video_state: "PUBLISHED", description: row.caption.slice(0, 2200), access_token: page.token },
    });
    return { videoId, postId: done.post_id ?? null, permalink: `https://www.facebook.com/reel/${videoId}` };
  }
  const videoId = await upload(page, "video_stories", row.media);
  const done = await graph<{ success?: boolean; post_id?: string }>(`/${page.id}/video_stories`, {
    method: "POST",
    query: { upload_phase: "finish", video_id: videoId, access_token: page.token },
  });
  return { videoId, postId: done.post_id ?? null, permalink: null };
}

const MAX_ATTEMPTS = 3;

/**
 * Encola y publica en Facebook los reels e historias en vídeo que ya salieron
 * en Instagram desde el panel (solo los publicados después de conectar la página).
 */
export async function processFacebook(max = 3) {
  const { page } = await pages();
  const settings = await fbSettings();
  if (!page || !settings.since || (!settings.reels && !settings.stories)) return { skipped: true };
  const kinds = [...(settings.reels ? ["reel"] : []), ...(settings.stories ? ["story"] : [])];
  const since = new Date(Math.max(Date.parse(settings.since), Date.now() - 2 * 86_400_000)).toISOString();

  // 1) Encolar lo nuevo de Instagram.
  const { data: ig } = await db
    .from("social_posts")
    .select("id,kind,caption,media,published_at")
    .eq("platform", "instagram")
    .eq("status", "published")
    .eq("origin", "panel")
    .in("kind", kinds)
    .gte("published_at", since)
    .order("published_at", { ascending: true })
    .limit(50);
  const videos = (ig ?? []).filter((r: any) => Array.isArray(r.media) && r.media.length === 1 && r.media[0]?.type === "video");
  if (videos.length) {
    await db.from("facebook_posts").upsert(
      videos.map((r: any) => ({ source_post: r.id, kind: r.kind, page_id: page.id })),
      { onConflict: "source_post", ignoreDuplicates: true },
    );
  }

  // 2) Publicar lo pendiente, de uno en uno.
  const { data: due } = await db
    .from("facebook_posts")
    .select("id,kind,attempts,source_post")
    .eq("status", "pending")
    .lte("next_at", new Date().toISOString())
    .order("created_at", { ascending: true })
    .limit(max);
  let published = 0, failed = 0;
  for (const f of due ?? []) {
    // Reserva la fila para no publicar dos veces si el cron se solapa.
    const { data: claimed } = await db
      .from("facebook_posts")
      .update({ status: "publishing", attempts: f.attempts + 1, updated_at: new Date().toISOString() })
      .eq("id", f.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    if (!claimed) continue;
    const { data: src } = await db.from("social_posts").select("caption,media").eq("id", f.source_post).maybeSingle();
    try {
      if (!src?.media?.[0]) throw Error("El vídeo original ya no existe");
      const r = await publishOne(page, { kind: f.kind, caption: src.caption ?? "", media: src.media[0] });
      await db
        .from("facebook_posts")
        .update({ status: "published", video_id: r.videoId, post_id: r.postId, permalink: r.permalink, error: null, published_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", f.id);
      published++;
    } catch (e) {
      const last = f.attempts + 1 >= MAX_ATTEMPTS;
      await db
        .from("facebook_posts")
        .update({
          status: last ? "failed" : "pending",
          error: safeError(e),
          next_at: new Date(Date.now() + (f.attempts + 1) * 10 * 60_000).toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", f.id);
      failed++;
    }
  }
  // Filas colgadas en "publishing" más de 30 minutos vuelven a la cola.
  await db
    .from("facebook_posts")
    .update({ status: "pending", updated_at: new Date().toISOString() })
    .eq("status", "publishing")
    .lt("updated_at", new Date(Date.now() - 30 * 60_000).toISOString());
  return { queued: videos.length, published, failed };
}

export async function retryFacebook(id: string) {
  await db.from("facebook_posts").update({ status: "pending", attempts: 0, error: null, next_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", id).in("status", ["failed"]);
}
