// Conexión con Restream: OAuth de la cuenta del corresponsal, renovación de tokens
// y detección del directo en curso. Los tokens y el secreto de la app se quedan
// en el servidor (app_secrets y restream_connections).
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { pickLive, type RestreamEvent } from "./restream";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tablas sin tipos generados
const db = supabaseAdmin as any;
const API = "https://api.restream.io";
const KEYS = { id: "restream_client_id", secret: "restream_client_secret" } as const;
export const RESTREAM_SCOPES = "profile.read stream.read chat.read channels.read";
/** Como mucho una consulta a Restream por cuenta cada 45 segundos. */
const MIN_CHECK_MS = 45_000;

export async function restreamApp() {
  const { data } = await db
    .from("app_secrets")
    .select("key,value")
    .in("key", [KEYS.id, KEYS.secret]);
  const m = new Map<string, string>(
    (data ?? []).map((r: { key: string; value: string }) => [r.key, r.value]),
  );
  return {
    id: m.get(KEYS.id) || process.env.RESTREAM_CLIENT_ID || "",
    secret: m.get(KEYS.secret) || process.env.RESTREAM_CLIENT_SECRET || "",
  };
}

export async function saveRestreamApp(id?: string, secret?: string) {
  const now = new Date().toISOString();
  const rows = [
    ...(id ? [{ key: KEYS.id, value: id, updated_at: now }] : []),
    ...(secret ? [{ key: KEYS.secret, value: secret, updated_at: now }] : []),
  ];
  if (!rows.length) return;
  const { error } = await db.from("app_secrets").upsert(rows, { onConflict: "key" });
  if (error) throw Error("No se pudieron guardar los datos de la app de Restream");
}

/** Cada corresponsal puede conectar hasta 3 cuentas de Restream (huecos 1, 2 y 3). */
export const MAX_SLOTS = 3;

function missing(e: { message?: string } | null) {
  return /restream_|does not exist|schema cache|slot/i.test(e?.message ?? "");
}
function check(e: { message?: string } | null, what: string) {
  if (!e) return;
  if (missing(e))
    throw Error(
      "Falta aplicar en Supabase las migraciones de Restream (20261228000200_restream_live.sql y 20261229000200_restream_slots.sql)",
    );
  throw Error(what);
}

async function tokenRequest(body: Record<string, string>) {
  const app = await restreamApp();
  if (!app.id || !app.secret) throw Error("Faltan los datos de la app de Restream");
  const res = await fetch(API + "/oauth/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: "Basic " + btoa(`${app.id}:${app.secret}`),
    },
    body: new URLSearchParams(body).toString(),
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => null)) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  } | null;
  if (!res.ok || !json?.access_token || !json.refresh_token)
    throw Error("Restream rechazó la autorización. Vuelve a conectar la cuenta.");
  return {
    access_token: json.access_token,
    refresh_token: json.refresh_token,
    expires_at: new Date(Date.now() + (json.expires_in ?? 3600) * 1000).toISOString(),
  };
}

async function api<T>(path: string, token: string): Promise<T> {
  const res = await fetch(API + path, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw Object.assign(Error("Restream no respondió"), { status: res.status });
  return (await res.json()) as T;
}

export async function authorizeUrl(state: string, redirectUri: string) {
  const app = await restreamApp();
  if (!app.id) throw Error("Falta el Client ID de la app de Restream (lo guarda administración)");
  const u = new URL(API + "/login");
  u.searchParams.set("response_type", "code");
  u.searchParams.set("client_id", app.id);
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("state", state);
  return u.toString();
}

export async function startConnect(
  bureau: string,
  slot: number,
  userId: string,
  redirectUri: string,
) {
  const state = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  await db
    .from("restream_oauth_states")
    .delete()
    .lt("created_at", new Date(Date.now() - 600_000).toISOString());
  const { error } = await db
    .from("restream_oauth_states")
    .insert({ state, bureau, slot, user_id: userId, redirect_uri: redirectUri });
  check(error, "No se pudo iniciar la conexión con Restream");
  return authorizeUrl(state, redirectUri);
}

function back(request: Request, ok: boolean, message?: string) {
  const url = new URL("/mi-directo", request.url);
  url.searchParams.set("restream", ok ? "ok" : "error");
  if (message) url.searchParams.set("mensaje", message.slice(0, 200));
  return new Response(null, {
    status: 302,
    headers: { Location: url.toString(), "Cache-Control": "no-store" },
  });
}

export async function handleCallback(request: Request) {
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code");
  if (!/^[0-9a-f]{48}$/.test(state)) return back(request, false, "Estado de conexión inválido");
  const { data: saved } = await db
    .from("restream_oauth_states")
    .delete()
    .eq("state", state)
    .select("bureau,slot,user_id,redirect_uri,created_at")
    .maybeSingle();
  if (!saved || Date.now() - Date.parse(saved.created_at) > 600_000)
    return back(request, false, "La conexión caducó. Vuelve a intentarlo.");
  if (!code) return back(request, false, "Permiso denegado en Restream");
  try {
    const t = await tokenRequest({
      grant_type: "authorization_code",
      redirect_uri: saved.redirect_uri,
      code,
    });
    const profile = await api<{ username?: string }>("/v2/user/profile", t.access_token).catch(
      () => null,
    );
    const chat = await api<{ webchatUrl?: string }>("/v2/user/webchat/url", t.access_token).catch(
      () => null,
    );
    const webchat =
      chat?.webchatUrl && /^https:\/\/chat\.restream\.io\//.test(chat.webchatUrl)
        ? chat.webchatUrl
        : null;
    const { error } = await db.from("restream_connections").upsert(
      {
        bureau: saved.bureau,
        slot: saved.slot ?? 1,
        ...t,
        username: profile?.username ?? null,
        webchat_url: webchat,
        connected_by: saved.user_id,
        checked_at: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "bureau,slot" },
    );
    if (error) throw Error("No se pudo guardar la conexión");
    return back(request, true);
  } catch (e) {
    return back(request, false, e instanceof Error ? e.message : "No se pudo conectar Restream");
  }
}

type Connection = {
  bureau: string;
  slot: number;
  access_token: string;
  refresh_token: string;
  expires_at: string;
  checked_at: string | null;
};

async function freshToken(c: Connection) {
  if (Date.parse(c.expires_at) - Date.now() > 120_000) return c.access_token;
  const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: c.refresh_token });
  await db
    .from("restream_connections")
    .update({ ...t, updated_at: new Date().toISOString() })
    .eq("bureau", c.bureau)
    .eq("slot", c.slot);
  return t.access_token;
}

/** Canal de YouTube (enlace /channel/UC…) de una dirección de canal, @usuario o /c/. */
export async function resolveYoutubeChannel(url: string | null | undefined) {
  if (!url) return null;
  const { youtubeChannelId, safePlatformUrl } = await import("./restream");
  const direct = youtubeChannelId(url);
  if (direct) return `https://www.youtube.com/channel/${direct}`;
  const safe = safePlatformUrl(/^https?:/.test(url) ? url : `https://www.youtube.com/${url.replace(/^\/+/, "")}`, "youtube");
  if (!safe) return null;
  try {
    const res = await fetch(safe, {
      headers: { "Accept-Language": "es", Cookie: "CONSENT=YES+1", "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(8_000),
    });
    const html = await res.text();
    const id =
      html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/)?.[1] ??
      html.match(/"externalId":"(UC[\w-]{22})"/)?.[1];
    return id ? `https://www.youtube.com/channel/${id}` : null;
  } catch {
    return null;
  }
}

/**
 * En los directos por RTMP Restream no siempre da el enlace del vídeo de YouTube. Entonces
 * se usa el canal de destino (permiso channels.read) o el YouTube del perfil.
 */
async function youtubeFallback(c: Connection, token: string, channelId: number | undefined) {
  if (channelId) {
    const ch = await api<{ channelUrl?: string }>(`/v2/user/channels/${channelId}`, token).catch(() => null);
    const url = await resolveYoutubeChannel(ch?.channelUrl);
    if (url) return url;
  }
  const { data } = await db.from("bureaus").select("youtube").eq("slug", c.bureau).maybeSingle();
  return resolveYoutubeChannel((data as { youtube?: string } | null)?.youtube);
}

/** Consulta una cuenta de Restream y guarda si está en directo. */
export async function syncBureau(c: Connection, force = false) {
  if (!force && c.checked_at && Date.now() - Date.parse(c.checked_at) < MIN_CHECK_MS) return;
  await db
    .from("restream_connections")
    .update({ checked_at: new Date().toISOString() })
    .eq("bureau", c.bureau)
    .eq("slot", c.slot);
  const token = await freshToken(c);
  const events = await api<RestreamEvent[]>("/v2/user/events/in-progress", token);
  const list = Array.isArray(events) ? events : [];
  const live = pickLive(list);
  const now = new Date().toISOString();
  if (live && !live.youtubeUrl) {
    const { RESTREAM_PLATFORM } = await import("./restream");
    const ev = list.find((e) => String(e.id) === live.eventId);
    const yt = ev?.destinations?.find((d) => d.streamingPlatformId === RESTREAM_PLATFORM.youtube);
    if (yt) live.youtubeUrl = await youtubeFallback(c, token, yt.channelId);
  }
  if (live) {
    await db.from("restream_lives").upsert(
      {
        bureau: c.bureau,
        slot: c.slot,
        event_id: live.eventId,
        title: live.title,
        youtube_url: live.youtubeUrl,
        tiktok_url: live.tiktokUrl,
        started_at: live.startedAt,
        ended_at: null,
        updated_at: now,
      },
      { onConflict: "bureau,slot" },
    );
  } else {
    await db
      .from("restream_lives")
      .update({ ended_at: now, updated_at: now })
      .eq("bureau", c.bureau)
      .eq("slot", c.slot)
      .is("ended_at", null);
  }
  return live;
}

/** Revisa todas las cuentas conectadas (proceso de cada minuto o visitas a la web). */
export async function syncAll() {
  const { data, error } = await db
    .from("restream_connections")
    .select("bureau,slot,access_token,refresh_token,expires_at,checked_at");
  if (error) return;
  for (const c of (data ?? []) as Connection[])
    await syncBureau(c).catch(() => console.error("[restream] sync failed"));
}

/** Comprueba ya todas las cuentas del perfil; devuelve el primer directo encontrado. */
export async function syncOne(bureau: string) {
  const { data, error } = await db
    .from("restream_connections")
    .select("bureau,slot,access_token,refresh_token,expires_at,checked_at")
    .eq("bureau", bureau)
    .order("slot");
  check(error, "No se pudo leer la conexión con Restream");
  if (!data?.length) throw Error("Este perfil no tiene Restream conectado");
  let found = null;
  for (const c of data as Connection[]) {
    const live = await syncBureau(c, true).catch(() => null);
    found ??= live ?? null;
  }
  return found;
}

export async function disconnect(bureau: string, slot: number) {
  const { error } = await db
    .from("restream_connections")
    .delete()
    .eq("bureau", bureau)
    .eq("slot", slot);
  check(error, "No se pudo desconectar Restream");
  await db
    .from("restream_lives")
    .update({ ended_at: new Date().toISOString() })
    .eq("bureau", bureau)
    .eq("slot", slot)
    .is("ended_at", null);
}

/** Nombre de la cuenta en el panel («YouTube + Instagram», «TikTok»…). */
export async function setLabel(bureau: string, slot: number, label: string) {
  const { error } = await db
    .from("restream_connections")
    .update({ label: label || null, updated_at: new Date().toISOString() })
    .eq("bureau", bureau)
    .eq("slot", slot);
  check(error, "No se pudo guardar el nombre");
}

/** Estado para el panel: nunca incluye tokens. */
export async function status(bureaus: string[]) {
  const [{ data: conns, error }, { data: lives }] = await Promise.all([
    db
      .from("restream_connections")
      .select("bureau,slot,label,username,checked_at,updated_at")
      .order("slot")
      .in("bureau", bureaus),
    db
      .from("restream_lives")
      .select("bureau,slot,title,youtube_url,tiktok_url,started_at,ended_at")
      .in("bureau", bureaus),
  ]);
  check(error, "No se pudo leer el estado de Restream");
  return { connections: conns ?? [], lives: lives ?? [] };
}

type ActiveLive = {
  bureau: string;
  title: string;
  youtube_url: string | null;
  tiktok_url: string | null;
  started_at: string;
};

/** Une los directos de las cuentas de un mismo perfil en uno solo (YouTube de una, TikTok de otra). */
export function mergeLives(rows: ActiveLive[]) {
  const by = new Map<string, ActiveLive>();
  for (const l of [...rows].sort((a, b) => a.started_at.localeCompare(b.started_at))) {
    const prev = by.get(l.bureau);
    by.set(
      l.bureau,
      prev
        ? {
            ...prev,
            title: prev.title || l.title,
            youtube_url: prev.youtube_url ?? l.youtube_url,
            tiktok_url: prev.tiktok_url ?? l.tiktok_url,
          }
        : { ...l },
    );
  }
  return [...by.values()];
}

/** Directos de Restream activos (máximo 12 h, por si Restream no informa del final). */
export async function activeLives() {
  const since = new Date(Date.now() - 12 * 3600_000).toISOString();
  const { data, error } = await db
    .from("restream_lives")
    .select("bureau,title,youtube_url,tiktok_url,started_at")
    .is("ended_at", null)
    .gt("started_at", since);
  if (error) return [];
  return mergeLives((data ?? []) as ActiveLive[]);
}

/** Chats de Restream de todas las cuentas del perfil (cada cuenta une los de sus redes). */
export async function webchats(bureau: string) {
  const { data } = await db
    .from("restream_connections")
    .select("slot,label,webchat_url")
    .eq("bureau", bureau)
    .not("webchat_url", "is", null)
    .order("slot");
  return ((data ?? []) as { slot: number; label: string | null; webchat_url: string }[])
    .filter((c) => /^https:\/\/chat\.restream\.io\//.test(c.webchat_url))
    .map((c) => ({ label: c.label || `Cuenta ${c.slot}`, url: c.webchat_url }));
}

export async function webchatUrl(bureau: string) {
  const { data } = await db
    .from("restream_connections")
    .select("webchat_url")
    .eq("bureau", bureau)
    .not("webchat_url", "is", null)
    .order("slot")
    .limit(1)
    .maybeSingle();
  return (data?.webchat_url as string | null) ?? null;
}

/** Directos en curso con los datos públicos que necesita la app móvil (sin tokens). */
export async function liveCorrespondents() {
  await syncAll().catch(() => null);
  const lives = await activeLives();
  if (!lives.length) return [];
  const { data } = await db
    .from("bureaus")
    .select("slug,name,portrait,instagram,tiktok,youtube,visible")
    .in(
      "slug",
      lives.map((l) => l.bureau),
    );
  const profiles = new Map(
    ((data ?? []) as { slug: string; visible: boolean }[])
      .filter((p) => p.visible)
      .map((p) => [p.slug, p as Record<string, unknown>]),
  );
  const { youtubeId, youtubeEmbed } = await import("./restream");
  const out = [];
  for (const l of lives) {
    const p = profiles.get(l.bureau);
    if (!p) continue;
    out.push({
      slug: l.bureau,
      name: String(p.name ?? ""),
      portrait: (p.portrait as string) || null,
      title: l.title,
      startedAt: l.started_at,
      page: `https://deldeporte.com/directo/${l.bureau}`,
      youtubeUrl: l.youtube_url,
      youtubeId: youtubeId(l.youtube_url),
      youtubeEmbed: youtubeEmbed(l.youtube_url),
      tiktokUrl: l.tiktok_url,
      instagramProfile: (p.instagram as string) || null,
      tiktokProfile: (p.tiktok as string) || null,
      chats: await webchats(l.bureau),
    });
  }
  return out;
}

/**
 * Página pública «Directos»: corresponsales visibles que emiten con Restream (al menos
 * una cuenta conectada), con los que están en vivo primero. Solo datos públicos.
 */
export async function liveDirectory() {
  const [{ data: conns }, lives] = await Promise.all([
    db.from("restream_connections").select("bureau"),
    activeLives(),
  ]);
  const slugs = [...new Set([...(conns ?? []).map((c: { bureau: string }) => c.bureau), ...lives.map((l) => l.bureau)])];
  if (!slugs.length) return [];
  const { data } = await db.from("bureaus").select("slug,name,portrait").in("slug", slugs).eq("visible", true);
  const live = new Map(lives.map((l) => [l.bureau, l]));
  return ((data ?? []) as { slug: string; name: string; portrait: string | null }[])
    .map((p) => {
      const l = live.get(p.slug);
      return {
        slug: p.slug,
        name: p.name,
        portrait: p.portrait || null,
        live: !!l,
        title: l?.title || null,
        startedAt: l?.started_at || null,
      };
    })
    .sort((a, b) => Number(b.live) - Number(a.live) || a.name.localeCompare(b.name, "es"));
}

/** Servidor de entrada de Restream que elige el más cercano automáticamente. */
export const RESTREAM_RTMP = "rtmp://live.restream.io/live";

/**
 * Datos para que la app móvil emita directamente a la cuenta de Restream del corresponsal
 * (permiso stream.read). Solo se entregan al propio corresponsal o a administración y
 * nunca se guardan ni se registran.
 */
export async function ingestFor(bureau: string, slot = 1) {
  const { data, error } = await db
    .from("restream_connections")
    .select("bureau,slot,access_token,refresh_token,expires_at,checked_at")
    .eq("bureau", bureau)
    .eq("slot", slot)
    .maybeSingle();
  check(error, "No se pudo leer la conexión con Restream");
  if (!data) throw Error(`La cuenta ${slot} de Restream no está conectada en Mi directo`);
  const token = await freshToken(data as Connection);
  const key = await api<{ streamKey?: string; srtUrl?: string | null }>("/v2/user/streamKey", token);
  if (!key.streamKey) throw Error("Restream no devolvió la clave de emisión");
  return {
    rtmpUrl: RESTREAM_RTMP,
    streamKey: key.streamKey,
    srtUrl: key.srtUrl ?? null,
  };
}

/**
 * Emisión desde el navegador: dirección WHIP del servidor intermedio (Cloudflare Stream o un
 * servidor propio) que recibe la cámara y la reenvía por RTMP a la cuenta 1 de Restream.
 * Es secreta como una clave de emisión: se guarda en app_secrets y solo la ve su perfil.
 */
const whipKey = (bureau: string) => `live_whip:${bureau}`;

export async function whipUrl(bureau: string) {
  const { data } = await db.from("app_secrets").select("value").eq("key", whipKey(bureau)).maybeSingle();
  const v = (data?.value as string | undefined) ?? "";
  return /^https:\/\//.test(v) ? v : null;
}

export async function saveWhipUrl(bureau: string, url: string) {
  if (!url) {
    await db.from("app_secrets").delete().eq("key", whipKey(bureau));
    return;
  }
  if (!/^https:\/\/[^\s]+$/.test(url)) throw Error("La dirección WHIP debe empezar por https://");
  const { error } = await db
    .from("app_secrets")
    .upsert({ key: whipKey(bureau), value: url, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw Error("No se pudo guardar la dirección de emisión");
}
