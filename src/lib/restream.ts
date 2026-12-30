// Utilidades puras de Restream (sin red): plataformas y lectura de eventos.
export const RESTREAM_PLATFORM = { youtube: 5, tiktok: 67 } as const;

export type RestreamDestination = {
  streamingPlatformId?: number;
  channelId?: number;
  externalUrl?: string | null;
};
export type RestreamEvent = {
  id: string;
  status?: string;
  title?: string;
  isRecordOnly?: boolean;
  startedAt?: number | null;
  destinations?: RestreamDestination[];
};

/** Solo enlaces https de YouTube y TikTok: nunca se muestra otra dirección. */
export function safePlatformUrl(url: string | null | undefined, platform: "youtube" | "tiktok") {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return null;
    const host = u.hostname.replace(/^(www|m)\./, "");
    const ok = platform === "youtube" ? ["youtube.com", "youtu.be"] : ["tiktok.com"];
    return ok.includes(host) ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Directo en curso (el primero que no sea solo grabación) con sus enlaces públicos. */
export function pickLive(events: RestreamEvent[]) {
  const e = events.find((x) => x?.id && x.status !== "finished" && !x.isRecordOnly);
  if (!e) return null;
  const url = (id: number, p: "youtube" | "tiktok") =>
    safePlatformUrl(e.destinations?.find((d) => d.streamingPlatformId === id)?.externalUrl, p);
  return {
    eventId: String(e.id),
    title: String(e.title ?? "").slice(0, 200),
    youtubeUrl: url(RESTREAM_PLATFORM.youtube, "youtube"),
    tiktokUrl: url(RESTREAM_PLATFORM.tiktok, "tiktok"),
    startedAt: e.startedAt ? new Date(e.startedAt * 1000).toISOString() : new Date().toISOString(),
  };
}

/** Id del vídeo de YouTube de un enlace watch, live, youtu.be o embed. */
export function youtubeId(url: string | null | undefined) {
  if (!url) return null;
  try {
    const u = new URL(url);
    const id =
      u.searchParams.get("v") ??
      (u.hostname.endsWith("youtu.be") ? u.pathname.slice(1) : null) ??
      u.pathname.match(/^\/(?:live|embed|shorts)\/([\w-]{11})/)?.[1] ??
      null;
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** Id de canal de YouTube (UC…) de un enlace /channel/UC…. */
export function youtubeChannelId(url: string | null | undefined) {
  if (!url) return null;
  if (!safePlatformUrl(url, "youtube")) return null;
  const m = new URL(url).pathname.match(/^\/channel\/(UC[\w-]{22})(?:\/|$)/);
  return m ? m[1] : null;
}

/**
 * Dirección del reproductor: el vídeo si se conoce o, si no, el directo en curso del
 * canal (YouTube muestra solo la emisión activa del canal).
 */
export function youtubeEmbed(url: string | null | undefined) {
  const id = youtubeId(url);
  if (id) return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&playsinline=1`;
  const ch = youtubeChannelId(url);
  return ch ? `https://www.youtube.com/embed/live_stream?channel=${ch}&autoplay=1&mute=1&playsinline=1` : null;
}
