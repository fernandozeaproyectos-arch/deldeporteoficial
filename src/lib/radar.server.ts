import process from "node:process";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  arrange, classify, excluded, isoSeconds, lineOf, nextCheck, regions, thumbnail, usable, videoKind,
  type ApiVideo, type ChannelKind, type RadarCard, type RadarSport, type RadarTopic, type VideoKind,
} from "./radar";

/**
 * Only door to the YouTube Data API. Visitors never reach it: they read our own tables.
 * Every call books its quota first, and the job stops at the daily cap.
 */
const db = supabaseAdmin as any;
const API = "https://www.googleapis.com/youtube/v3/";
const HOUR = 3_600_000;

export class RadarError extends Error {}
export const hasKey = () => !!process.env.YOUTUBE_API_KEY;

async function youtube(resource: "channels" | "playlistItems" | "videos", params: Record<string, string>): Promise<any[]> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) throw new RadarError("Falta la clave de la API de YouTube");
  const booked = await db.rpc("radar_reserve", { _units: 1 });
  if (booked.error) throw new RadarError("No se pudo registrar el consumo");
  if (booked.data !== true) throw new RadarError("Se alcanzó el tope diario de consultas");
  // The key travels in a header so that it never appears in a logged address.
  const response = await fetch(API + resource + "?" + new URLSearchParams(params), {
    headers: { "X-Goog-Api-Key": key },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) {
    if (response.status === 404) throw new RadarError("YouTube no encuentra este canal");
    if (response.status === 403) throw new RadarError("YouTube rechazó la consulta (cuota o permisos)");
    throw new RadarError("YouTube respondió con el error " + response.status);
  }
  const body = (await response.json()) as { items?: any[] };
  return body.items ?? [];
}

const chunks = <T,>(list: T[], size: number) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));
const must = (result: { error: unknown }, message: string) => {
  if (result.error) throw new RadarError(message);
};

export function channelRow(item: any) {
  const uploads = item?.contentDetails?.relatedPlaylists?.uploads;
  if (!item?.id || !item.snippet?.title || !uploads) return null;
  return {
    channel_id: item.id as string,
    handle: (item.snippet.customUrl as string) ?? null,
    title: item.snippet.title as string,
    thumb: (item.snippet.thumbnails?.default?.url as string) ?? null,
    uploads: uploads as string,
    fetched_at: new Date().toISOString(),
  };
}
export async function findChannel(input: { by: string; value: string }) {
  const items = await youtube("channels", { part: "snippet,contentDetails", [input.by]: input.value });
  const row = channelRow(items[0]);
  if (!row) throw new RadarError("YouTube no encuentra ese canal. Prueba con su dirección completa.");
  return row;
}

type Channel = {
  title: string;
  id: string; channel_id: string; uploads: string; kind: ChannelKind; sport: RadarSport; status: string;
  auto_publish: boolean; daily_limit: number; shorts: boolean; exclude: string[]; last_video_at: string | null;
};
type Stored = { video_id: string; channel: string; status: string; decided_by: string | null; locked: boolean };

/** One cycle. When nothing is due it makes no call at all. */
export async function syncRadar(force = false, now = Date.now()) {
  if (!hasKey()) return { ok: false, result: "Falta la clave de la API de YouTube" };
  const lease = await db.rpc("radar_lease", { _force: force });
  if (lease.error) return { ok: false, result: "Radar no está instalado" };
  if (lease.data !== true) return { ok: true, result: "En pausa o ya en marcha" };
  const at = (ms: number) => new Date(ms).toISOString();
  let calls = 0, found = 0, gone = 0;
  const problems: string[] = [];
  let failure: string | null = null;
  const ask: typeof youtube = (resource, params) => { calls++; return youtube(resource, params); };
  try {
    const config = await db.from("radar_settings").select("exclude").eq("id", true).maybeSingle();
    const global: string[] = config.data?.exclude ?? [];

    // 1. Names and pictures of every source, weekly (YouTube allows 30 days).
    const stale = await db.from("radar_channels").select("id,channel_id").neq("status", "blocked").lt("fetched_at", at(now - 7 * 24 * HOUR)).limit(50);
    if (stale.data?.length) {
      const items = await ask("channels", { part: "snippet,contentDetails", id: stale.data.map((c: Channel) => c.channel_id).join(","), maxResults: "50" });
      const fresh = new Map(items.map((item) => [item.id, channelRow(item)]));
      for (const c of stale.data as Channel[]) {
        const row = fresh.get(c.channel_id);
        must(await db.from("radar_channels").update(row ?? { status: "paused", last_error: "El canal ya no está disponible en YouTube" }).eq("id", c.id), "No se pudo actualizar una fuente");
      }
    }

    // 2. New uploads of the sources whose turn it is.
    const due = await db.from("radar_channels")
      .select("id,channel_id,uploads,kind,sport,status,auto_publish,daily_limit,shorts,exclude,last_video_at,title")
      .eq("status", "active").lte("next_check_at", at(now)).order("next_check_at").limit(20);
    must(due, "No se pudieron leer las fuentes");
    const wanted = new Map<string, Channel>();
    const latest = new Map<string, string | null>();
    for (const group of chunks(due.data as Channel[], 5))
      await Promise.all(group.map(async (c) => {
        try {
          const items = await ask("playlistItems", { part: "contentDetails", playlistId: c.uploads, maxResults: "10" });
          const dates = items.map((i) => i.contentDetails?.videoPublishedAt as string | undefined);
          latest.set(c.id, dates.filter(Boolean).sort().at(-1) ?? c.last_video_at);
          items.forEach((i, n) => {
            const when = Date.parse(dates[n] ?? "");
            if (i.contentDetails?.videoId && when > now - 7 * 24 * HOUR) wanted.set(i.contentDetails.videoId, c);
          });
        } catch (error) {
          const message = error instanceof RadarError ? error.message : "Sin respuesta de YouTube";
          problems.push(message);
          await db.from("radar_channels").update({ last_checked_at: at(now), next_check_at: at(now + 3 * HOUR), last_error: message }).eq("id", c.id);
        }
      }));

    // 3. Known videos: are they still public? Live ones more often.
    const known: Stored[] = [];
    for (const ids of chunks([...wanted.keys()], 100)) {
      const rows = await db.from("radar_videos").select("video_id").in("video_id", ids);
      must(rows, "No se pudieron leer los videos");
      for (const row of rows.data) wanted.delete(row.video_id);
    }
    const fields = "video_id,channel,status,decided_by,locked";
    const active = () => db.from("radar_videos").select(fields).eq("available", true).in("status", ["published", "pending"]);
    const [old, live] = await Promise.all([
      active().lt("fetched_at", at(now - 6 * HOUR)).order("fetched_at").limit(250),
      active().in("kind", ["live", "upcoming"]).lt("fetched_at", at(now - 25 * 60_000)).limit(50),
    ]);
    must(old, "No se pudieron leer los videos");
    must(live, "No se pudieron leer los videos");
    known.push(...new Map<string, Stored>([...old.data, ...live.data].map((row: Stored) => [row.video_id, row])).values());

    const ids = [...wanted.keys(), ...known.map((row) => row.video_id)];
    const answers = new Map<string, ApiVideo>();
    const asked = new Set<string>();
    for (const group of chunks(ids, 50)) {
      const items = await ask("videos", { part: "snippet,contentDetails,status,liveStreamingDetails,player", id: group.join(","), maxWidth: "1280", maxHeight: "1280" });
      group.forEach((id) => asked.add(id));
      for (const item of items) answers.set(item.id, item);
    }

    // 4. Save. Anything YouTube no longer offers leaves the page and loses its data.
    const all = await db.from("radar_channels").select("id,title,kind,sport,auto_publish,daily_limit,shorts,exclude,status");
    must(all, "No se pudieron leer las fuentes");
    const channels = new Map<string, Channel>(all.data.map((c: Channel) => [c.id, c]));
    const facts = (v: ApiVideo) => ({
      title: v.snippet!.title!, thumb: thumbnail(v), kind: videoKind(v), duration_s: isoSeconds(v.contentDetails?.duration),
      starts_at: v.liveStreamingDetails?.scheduledStartTime ?? null, lang: (v.snippet?.defaultAudioLanguage ?? v.snippet?.defaultLanguage)?.slice(0, 2).toLowerCase() ?? null,
      restricted: regions(v).restricted, available: true, fetched_at: at(now),
    });
    for (const group of chunks(known.filter((row) => asked.has(row.video_id)), 10))
      await Promise.all(group.map(async (row) => {
        const v = answers.get(row.video_id);
        if (!v || !usable(v)) {
          gone++;
          return must(await db.from("radar_videos").update({ available: false, title: null, thumb: null, fetched_at: at(now) }).eq("video_id", row.video_id), "No se pudo retirar un video");
        }
        const c = channels.get(row.channel)!;
        const patch: Record<string, unknown> = facts(v);
        if (!row.locked) Object.assign(patch, classify(v.snippet!.title!, c.sport, c));
        // A new title can bring an excluded word. Whatever a person decided stays.
        if (!row.decided_by && excluded(v.snippet!.title!, global, c.exclude)) patch.status = "rejected";
        must(await db.from("radar_videos").update(patch).eq("video_id", row.video_id), "No se pudo actualizar un video");
      }));

    const today = new Map<string, number>();
    const autos = [...new Set([...wanted.values()].filter((c) => c.auto_publish).map((c) => c.id))];
    if (autos.length) {
      const rows = await db.from("radar_videos").select("channel").in("channel", autos).eq("status", "published").gte("published_at", at(now - 24 * HOUR));
      must(rows, "No se pudo comprobar el límite por canal");
      for (const row of rows.data) today.set(row.channel, (today.get(row.channel) ?? 0) + 1);
    }
    const fresh = [...wanted].map(([id, c]) => ({ v: answers.get(id), c }))
      .filter((x): x is { v: ApiVideo; c: Channel } => !!x.v && usable(x.v) && x.v.snippet?.channelId === x.c.channel_id)
      .sort((a, b) => b.v.snippet!.publishedAt!.localeCompare(a.v.snippet!.publishedAt!))
      .map(({ v, c }) => {
        const row = facts(v);
        const refused = excluded(row.title, global, c.exclude) || (row.kind === "short" && !c.shorts);
        const used = today.get(c.id) ?? 0;
        const publish = !refused && c.auto_publish && used < c.daily_limit;
        if (publish) today.set(c.id, used + 1);
        return { ...row, ...classify(row.title, c.sport, c), video_id: v.id, channel: c.id, published_at: v.snippet!.publishedAt!, status: refused ? "rejected" : publish ? "published" : "pending" };
      });
    found = fresh.length;
    if (fresh.length) must(await db.from("radar_videos").upsert(fresh, { onConflict: "video_id", ignoreDuplicates: true }), "No se pudieron guardar los videos");
    await Promise.all([...latest].map(([id, last]) =>
      db.from("radar_channels").update({ last_checked_at: at(now), last_video_at: last, next_check_at: at(nextCheck(last, now)), last_error: null }).eq("id", id)));
    must(await db.rpc("radar_purge"), "No se pudo hacer la limpieza");
  } catch (error) {
    failure = error instanceof RadarError ? error.message : "Error inesperado";
    if (!(error instanceof RadarError)) console.error("[radar] sync failed", error);
  }
  const result = `${calls} consultas · ${found} videos nuevos · ${gone} retirados`;
  await db.from("radar_settings").update({ lease_until: null, last_result: result, last_error: failure ?? problems[0] ?? null }).eq("id", true);
  forgetFeed();
  return { ok: !failure, result, error: failure };
}

export type FeedQuery = { sport?: string; competition?: string; topic?: string; line?: string; shorts?: boolean; offset?: number; limit?: number };
export type Feed = { items: RadarCard[]; more: boolean; sports: string[]; competitions: string[] };
const EMPTY: Feed = { items: [], more: false, sports: [], competitions: [] };
let cache: { at: number; rows: (RadarCard & { channelId: string; priority: number })[] } | null = null;
export const forgetFeed = () => { cache = null; };

async function published(now: number) {
  if (cache && now - cache.at < 60_000) return cache.rows;
  // Not verified with YouTube for three days: better not to show it.
  const { data, error } = await db.from("radar_videos")
    .select("video_id,title,thumb,published_at,duration_s,kind,starts_at,sport,competition,topic,lang,restricted,featured_until,radar_channels!inner(id,title,kind,priority,status)")
    .eq("status", "published").eq("available", true).eq("radar_channels.status", "active")
    .gte("fetched_at", new Date(now - 72 * HOUR).toISOString())
    .gte("published_at", new Date(now - 21 * 24 * HOUR).toISOString())
    .order("published_at", { ascending: false }).limit(300);
  // Before the tables exist, the portal works exactly as without the radar.
  if (error || !data) return [];
  const rows = data.filter((v: any) => v.title && v.thumb && !(v.kind === "upcoming" && Date.parse(v.starts_at) < now - 6 * HOUR)).map((v: any) => ({
    id: v.video_id as string, title: v.title as string, thumb: v.thumb as string, channel: v.radar_channels.title as string,
    source: v.radar_channels.kind as ChannelKind, line: lineOf(v.radar_channels.kind), publishedAt: v.published_at as string,
    duration: v.duration_s as number | null, kind: v.kind as VideoKind, startsAt: v.starts_at as string | null, sport: v.sport as RadarSport,
    competition: v.competition as string | null, topic: v.topic as RadarTopic, lang: v.lang as string | null, restricted: !!v.restricted,
    featured: !!v.featured_until && Date.parse(v.featured_until) > now, channelId: v.radar_channels.id as string, priority: v.radar_channels.priority as number,
  }));
  cache = { at: now, rows };
  return rows as NonNullable<typeof cache>["rows"];
}

export async function feed(q: FeedQuery, now = Date.now()): Promise<Feed> {
  const rows = await published(now);
  if (!rows.length) return EMPTY;
  const line = rows.filter((r) => !q.line || r.line === q.line);
  const sport = line.filter((r) => !q.sport || r.sport === q.sport);
  const match = sport.filter((r) => (!q.competition || r.competition === q.competition) && (!q.topic || r.topic === q.topic)
    && (q.shorts === undefined || (r.kind === "short") === q.shorts));
  const sorted = arrange(match, now);
  const from = q.offset ?? 0, size = q.limit ?? 12;
  return {
    items: sorted.slice(from, from + size).map(({ channelId: _c, priority: _p, ...card }) => card),
    more: sorted.length > from + size,
    sports: [...new Set(rows.map((r) => r.sport))],
    competitions: [...new Set(sport.flatMap((r) => (r.competition ? [r.competition] : [])))],
  };
}
