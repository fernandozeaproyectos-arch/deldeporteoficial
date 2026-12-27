import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAction } from "./editorial-access";
import { FOOTBALL_REGIONS } from "./football-region";
import { device, parseChannelInput, RADAR_KINDS, RADAR_SPORTS, RADAR_TOPICS, type ChannelKind, type RadarSport, type RadarTopic, type VideoKind } from "./radar";

const slugs = <T extends string>(list: readonly T[]) => z.enum(list as unknown as [T, ...T[]]);
const sport = slugs(RADAR_SPORTS);
const topic = slugs(Object.keys(RADAR_TOPICS) as RadarTopic[]);
const kind = slugs(Object.keys(RADAR_KINDS) as ChannelKind[]);
const competition = slugs(FOOTBALL_REGIONS.map((r) => r.slug));
const words = z.array(z.string().trim().min(2).max(60)).max(60);

export const radarFeed = createServerFn({ method: "GET" })
  .validator((v: unknown) => z.object({
    sport: sport.optional(), competition: competition.optional(), topic: topic.optional(), line: z.enum(["radar", "creadores"]).optional(),
    shorts: z.boolean().optional(), offset: z.number().int().min(0).max(300).optional(), limit: z.number().int().min(1).max(24).optional(),
  }).strict().parse(v ?? {}))
  .handler(async ({ data }) => (await import("./radar.server")).feed(data));

/** Anonymous sums. The address, the browser and the reader are never stored. */
export const radarTrack = createServerFn({ method: "POST" })
  .validator((v: unknown) => z.object({
    surface: z.enum(["radar", "videos"]),
    events: z.array(z.object({ item: z.string().regex(/^[\w-]{11}$|^[0-9a-f-]{36}$/), click: z.boolean() }).strict()).min(1).max(60),
  }).strict().parse(v))
  .handler(async ({ data }) => {
    const headers = getRequest().headers;
    const agent = headers.get("user-agent") ?? "";
    if (/bot|crawl|spider|preview|headless/i.test(agent) && !/HeadlessChrome/.test(agent)) return null;
    const code = headers.get("cf-ipcountry") ?? "";
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const r = await (supabaseAdmin as any).rpc("radar_count", {
      _events: data.events, _surface: data.surface, _device: device(agent), _country: /^[A-Z0-9]{2}$/.test(code) ? code : "XX",
    });
    if (r.error) console.error("[radar] interaction not counted");
    return null;
  });

export type AdminChannel = {
  id: string; channel_id: string; handle: string | null; title: string; thumb: string | null; kind: ChannelKind; sport: RadarSport; lang: "es" | "en" | "otro";
  status: "pending" | "active" | "paused" | "blocked"; auto_publish: boolean; priority: number; daily_limit: number; shorts: boolean; exclude: string[];
  identity_note: string | null; verified_at: string | null; last_checked_at: string | null; last_video_at: string | null; last_error: string | null;
};
export type AdminVideo = {
  video_id: string; title: string | null; thumb: string | null; published_at: string; duration_s: number | null; kind: VideoKind; sport: RadarSport;
  competition: string | null; topic: RadarTopic; status: "pending" | "published" | "rejected" | "withdrawn"; available: boolean; featured_until: string | null;
  restricted: boolean; channel: string;
};
const VIDEO_FIELDS = "video_id,title,thumb,published_at,duration_s,kind,sport,competition,topic,status,available,featured_until,restricted,channel";
const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
const fail = (error: unknown, message: string) => {
  if (error) throw new Error(message);
};

export const radarAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({ status: z.enum(["pending", "published", "rejected", "withdrawn"]).default("pending"), channel: z.string().uuid().optional() }).strict().parse(v ?? {}))
  .handler(async ({ context, data }) => {
    await requireAction(context, "radar");
    const db = await admin();
    const { hasKey } = await import("./radar.server");
    let list = db.from("radar_videos").select(VIDEO_FIELDS).eq("status", data.status).order("published_at", { ascending: false }).limit(60);
    if (data.channel) list = list.eq("channel", data.channel);
    if (data.status === "pending") list = list.eq("available", true);
    const [settings, channels, videos, quota, waiting] = await Promise.all([
      db.from("radar_settings").select("enabled,unit_cap,exclude,last_run_at,last_result,last_error").eq("id", true).maybeSingle(),
      db.from("radar_channels").select("id,channel_id,handle,title,thumb,kind,sport,lang,status,auto_publish,priority,daily_limit,shorts,exclude,identity_note,verified_at,last_checked_at,last_video_at,last_error").order("title"),
      list,
      db.from("radar_quota").select("day,units").order("day", { ascending: false }).limit(14),
      db.from("radar_videos").select("video_id", { count: "exact", head: true }).eq("status", "pending").eq("available", true),
    ]);
    // Without the tables the panel explains what is missing instead of failing.
    if (settings.error || channels.error || videos.error) return { installed: false as const, key: hasKey() };
    return {
      installed: true as const, key: hasKey(),
      settings: settings.data as { enabled: boolean; unit_cap: number; exclude: string[]; last_run_at: string | null; last_result: string | null; last_error: string | null },
      channels: channels.data as AdminChannel[], videos: videos.data as AdminVideo[],
      quota: (quota.data ?? []) as { day: string; units: number }[], waiting: (waiting.count ?? 0) as number,
    };
  });

export const addRadarChannel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({ input: z.string().trim().min(3).max(200), kind, sport, lang: z.enum(["es", "en", "otro"]), note: z.string().trim().max(300).optional() }).strict().parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context, "radarSources");
    const parsed = parseChannelInput(data.input);
    if (!parsed) throw new Error("Escribe la dirección del canal, su @usuario o su identificador");
    const { findChannel, RadarError } = await import("./radar.server");
    let row;
    try {
      row = await findChannel(parsed);
    } catch (error) {
      throw new Error(error instanceof RadarError ? error.message : "No se pudo consultar YouTube");
    }
    const db = await admin();
    const known = await db.from("radar_channels").select("status").eq("channel_id", row.channel_id).maybeSingle();
    fail(known.error, "No se pudo guardar la fuente");
    if (known.data) throw new Error(known.data.status === "blocked" ? "Este canal está bloqueado" : "Este canal ya está en la lista");
    const saved = await db.from("radar_channels").insert({ ...row, kind: data.kind, sport: data.sport, lang: data.lang, identity_note: data.note || null, created_by: context.userId });
    fail(saved.error, "No se pudo guardar la fuente");
    return { title: row.title, handle: row.handle };
  });

export const saveRadarChannel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({
    id: z.string().uuid(),
    patch: z.object({
      kind, sport, lang: z.enum(["es", "en", "otro"]), status: z.enum(["pending", "active", "paused", "blocked"]), auto_publish: z.boolean(),
      priority: z.number().int().min(1).max(5), daily_limit: z.number().int().min(1).max(20), shorts: z.boolean(), exclude: words,
      identity_note: z.string().trim().max(300), verified: z.literal(true),
    }).partial().strict(),
  }).strict().parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context, "radarSources");
    const db = await admin();
    const { verified, ...patch } = data.patch;
    const now = new Date().toISOString();
    const update: Record<string, unknown> = { ...patch };
    if (verified) {
      if (!patch.identity_note) throw new Error("Indica cómo comprobaste que el canal es auténtico");
      Object.assign(update, { verified_at: now, verified_by: context.userId });
    }
    if (patch.status === "active") update.next_check_at = now;
    if (patch.status && patch.status !== "active") update.auto_publish = false;
    const saved = await db.from("radar_channels").update(update).eq("id", data.id).select("id").maybeSingle();
    if (saved.error?.code === "23514") throw new Error("Confirma primero la identidad del canal");
    fail(saved.error || !saved.data, "No se pudo guardar la fuente");
    (await import("./radar.server")).forgetFeed();
    return null;
  });

export const decideRadarVideos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({
    ids: z.array(z.string().regex(/^[\w-]{11}$/)).min(1).max(60),
    status: z.enum(["published", "rejected", "withdrawn"]).optional(),
    featureHours: z.number().int().min(0).max(168).optional(),
    labels: z.object({ sport, competition: competition.nullable(), topic }).strict().optional(),
  }).strict().parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context, "radar");
    const db = await admin();
    const update: Record<string, unknown> = {};
    if (data.status) Object.assign(update, { status: data.status, decided_by: context.userId, decided_at: new Date().toISOString(), ...(data.status === "published" ? {} : { featured_until: null }) });
    if (data.featureHours !== undefined) update.featured_until = data.featureHours ? new Date(Date.now() + data.featureHours * 3_600_000).toISOString() : null;
    if (data.labels) Object.assign(update, data.labels, { competition: data.labels.sport === "futbol" ? data.labels.competition : null, locked: true });
    if (!Object.keys(update).length) return null;
    let query = db.from("radar_videos").update(update).in("video_id", data.ids);
    if (data.status === "published") query = query.eq("available", true);
    fail((await query).error, "No se pudo guardar el cambio");
    (await import("./radar.server")).forgetFeed();
    return null;
  });

export const saveRadarSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({ enabled: z.boolean(), unit_cap: z.number().int().min(0).max(9000), exclude: words }).partial().strict().parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context, "radarSources");
    fail((await (await admin()).from("radar_settings").update(data).eq("id", true)).error, "No se pudieron guardar los ajustes");
    return null;
  });

export const runRadar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "radarSources");
    const { syncRadar, forgetFeed } = await import("./radar.server");
    const outcome = await syncRadar(true);
    forgetFeed();
    return outcome;
  });

export type StatRow = { day: string; item: string; line: "originals" | "radar" | "creadores"; channel: string | null; sport: string; device: string; country: string; impressions: number; clicks: number };
export const radarReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({ days: z.union([z.literal(7), z.literal(30), z.literal(90)]) }).strict().parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context, "radar");
    const db = await admin();
    const since = new Date(Date.now() - (data.days - 1) * 86_400_000).toISOString().slice(0, 10);
    const rows: StatRow[] = [];
    for (let from = 0; from < 20_000; from += 1000) {
      const page = await db.from("radar_stats").select("day,item,line,channel,sport,device,country,impressions,clicks").gte("day", since)
        .order("day").order("item").order("line").order("sport").order("surface").order("device").order("country").range(from, from + 999);
      fail(page.error, "No se pudieron leer las estadísticas");
      rows.push(...page.data);
      if (page.data.length < 1000) break;
    }
    const { summarize } = await import("./radar-report");
    const report = summarize(rows);
    const videoIds = report.items.filter((r) => /^[\w-]{11}$/.test(r.key)).map((r) => r.key);
    const articleIds = report.items.filter((r) => r.key.length === 36).map((r) => r.key);
    const [channels, videos, articles] = await Promise.all([
      db.from("radar_channels").select("id,title"),
      videoIds.length ? db.from("radar_videos").select("video_id,title").in("video_id", videoIds) : { data: [] },
      articleIds.length ? db.from("articles").select("id,title").in("id", articleIds) : { data: [] },
    ]);
    const names = new Map<string, string>([
      ...(channels.data ?? []).map((c: any) => [c.id, c.title] as [string, string]),
      ...(videos.data ?? []).map((c: any) => [c.video_id, c.title ?? "Video retirado"] as [string, string]),
      ...(articles.data ?? []).map((c: any) => [c.id, c.title] as [string, string]),
    ]);
    const named = (list: typeof report.items) => list.map((r) => ({ ...r, name: names.get(r.key) ?? "Video retirado" }));
    return { ...report, items: named(report.items), channels: named(report.channels) };
  });
