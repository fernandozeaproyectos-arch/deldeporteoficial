/* eslint-disable @typescript-eslint/no-explicit-any -- el cliente de Supabase de servidor no tiene tipos generados para estas tablas (mismo patrón que el resto de src/lib/social) */
// Social Media Analytics: junta publicaciones, lecturas históricas, cuentas y
// fecha base, y aplica los cálculos puros de ./analytics. Solo servidor.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { instagramToken, tiktokToken } from "./accounts.server";
import { igGet, igProfile, igRecentMedia } from "./instagram-api.server";
import { tiktokUser, tiktokVideos } from "./tiktok-api.server";
import {
  beforeAfter,
  bestTimes,
  comparePeriods,
  dailyCumulative,
  engagementRate,
  followersAt,
  formats,
  inRange,
  project,
  topics,
  totals,
  watchedPct,
  type Platform,
  type Snap,
  type Video,
} from "./analytics";

const db = supabaseAdmin as any;
const DAY = 86_400_000;
const num = (v: unknown) => (v == null ? null : Number.isFinite(Number(v)) ? Number(v) : null);

/** Qué ofrece cada red por API (lo demás se muestra como "no disponible"). */
export const AVAILABILITY = {
  instagram: {
    available: [
      "Reproducciones",
      "Alcance (cuentas únicas)",
      "Me gusta",
      "Comentarios",
      "Compartidos",
      "Guardados",
      "Tiempo medio de reproducción (reels)",
      "Tiempo total visto (reels)",
      "Seguidores de la cuenta",
    ],
    missing: [
      "Retención segundo a segundo",
      "Porcentaje de visualización completa",
      "Impresiones (Meta las retiró en 2025; ahora cuentan como reproducciones)",
    ],
  },
  tiktok: {
    available: [
      "Reproducciones",
      "Me gusta",
      "Comentarios",
      "Compartidos",
      "Duración del vídeo",
      "Seguidores y me gusta totales de la cuenta",
    ],
    missing: [
      "Alcance",
      "Guardados",
      "Tiempo medio de reproducción",
      "Retención",
      "Datos demográficos (la API pública de TikTok no los ofrece)",
    ],
  },
  web: {
    missing: [
      "Tráfico que llega a DelDeporte.com desde cada vídeo (la web aún no guarda el origen de la visita)",
    ],
  },
};

/** Lectura diaria de seguidores de las cuentas (como mucho una cada 20 h por red). */
export async function snapshotAccounts(now = Date.now()) {
  const last = await db
    .from("social_account_snapshots")
    .select("platform,at")
    .gte("at", new Date(now - 20 * 3600_000).toISOString());
  if (last.error) return; // migración pendiente
  const done = new Set((last.data ?? []).map((r: any) => r.platform));
  const rows: any[] = [];
  if (!done.has("instagram")) {
    const auth = await instagramToken().catch(() => null);
    if (auth)
      try {
        const p = await igProfile(auth.token);
        const extra: Record<string, unknown> = {};
        for (const breakdown of ["country", "age", "gender"])
          try {
            const r = await igGet(`${auth.accountId}/insights`, auth.token, {
              metric: "follower_demographics",
              period: "lifetime",
              metric_type: "total_value",
              breakdown,
            });
            const res = r?.data?.[0]?.total_value?.breakdowns?.[0]?.results ?? [];
            extra[breakdown] = res
              .map((x: any) => ({ key: x.dimension_values?.[0], value: x.value }))
              .sort((a: any, b: any) => b.value - a.value)
              .slice(0, 8);
          } catch {
            /* Meta exige 100 seguidores o más para dar datos demográficos */
          }
        rows.push({
          platform: "instagram",
          followers: p.followers,
          following: p.follows,
          media_count: p.media,
          likes_total: null,
          extra,
        });
      } catch {
        /* sin conexión con Instagram */
      }
  }
  if (!done.has("tiktok")) {
    const auth = await tiktokToken().catch(() => null);
    if (auth)
      try {
        const u = await tiktokUser(auth.token);
        rows.push({
          platform: "tiktok",
          followers: u.followers,
          following: u.following,
          media_count: u.videos,
          likes_total: u.likes,
          extra: {},
        });
      } catch {
        /* sin conexión con TikTok */
      }
  }
  if (rows.length) await db.from("social_account_snapshots").insert(rows);
}

type Filters = { bureau: string | null; platform: Platform | null; from: number; to: number };

async function loadPosts(f: Filters) {
  const full =
    "id,platform,kind,caption,title,media_id,permalink,thumb,published_at,duration_s,bureau,origin";
  const build = (fields: string) => {
    let q = db
      .from("social_posts")
      .select(fields)
      .eq("status", "published")
      .not("media_id", "is", null)
      .order("published_at", { ascending: false })
      .limit(1000);
    if (f.bureau) q = q.eq("bureau", f.bureau);
    if (f.platform) q = q.eq("platform", f.platform);
    return q;
  };
  let r = await build(full);
  if (r.error)
    r = await build("id,platform,kind,caption,media_id,permalink,thumb,published_at,bureau");
  if (r.error) throw Error("No se pudieron leer las publicaciones");
  return r.data as any[];
}

async function loadSnaps(mediaIds: string[], since: number) {
  if (!mediaIds.length) return [] as any[];
  const out: any[] = [];
  for (let i = 0; i < mediaIds.length; i += 150) {
    const chunk = mediaIds.slice(i, i + 150);
    let r = await db
      .from("social_metric_snapshots")
      .select(
        "platform,media_id,at,views,reach,likes,comments,shares,saves,avg_watch_ms,total_watch_ms,interactions",
      )
      .in("media_id", chunk)
      .gte("at", new Date(since).toISOString())
      .order("at", { ascending: true })
      .limit(20000);
    if (r.error)
      r = await db
        .from("social_metric_snapshots")
        .select("platform,media_id,at,views,reach,likes,comments,shares,saves")
        .in("media_id", chunk)
        .gte("at", new Date(since).toISOString())
        .order("at", { ascending: true })
        .limit(20000);
    out.push(...(r.data ?? []));
  }
  return out;
}

async function webViews(bureau: string, from: number, to: number) {
  const person = await db.from("bureaus").select("account").eq("slug", bureau).maybeSingle();
  const tagged = await db.from("bureau_stories").select("article").eq("bureau", bureau).limit(500);
  const ids = (tagged.data ?? []).map((r: any) => r.article);
  const owner = [
    person.data?.account ? "author_id.eq." + person.data.account : "",
    ids.length ? "id.in.(" + ids.join(",") + ")" : "",
  ].filter(Boolean);
  if (!owner.length) return { pieces: 0, total: 0, period: 0 };
  const arts = await db
    .from("articles")
    .select("id")
    .eq("status", "published")
    .or(owner.join(","))
    .limit(500);
  const artIds = (arts.data ?? []).map((a: any) => a.id);
  if (!artIds.length) return { pieces: 0, total: 0, period: 0 };
  const views = await db
    .from("article_views")
    .select("day,views")
    .in("article", artIds)
    .limit(20000);
  const fromDay = new Date(from).toISOString().slice(0, 10);
  const toDay = new Date(to).toISOString().slice(0, 10);
  let total = 0;
  let period = 0;
  for (const r of views.data ?? []) {
    total += r.views ?? 0;
    if (r.day >= fromDay && r.day <= toDay) period += r.views ?? 0;
  }
  return { pieces: artIds.length, total, period };
}

export async function analyticsReport(f: Filters, opts: { refresh?: boolean } = {}) {
  const now = Date.now();
  if (opts.refresh) {
    await snapshotAccounts(now).catch(() => null);
  }
  const posts = await loadPosts(f);
  if (opts.refresh) {
    const { takeSnapshots } = await import("./bureau-stats.server");
    const recent = posts.filter((p) => now - Date.parse(p.published_at) < 45 * DAY).slice(0, 40);
    await takeSnapshots(recent, { force: true, max: 40 }).catch(() => null);
  }
  const ids = posts.map((p) => p.media_id);
  const snaps = await loadSnaps(ids, 0);
  const latest = new Map<string, any>();
  for (const s of snaps) latest.set(s.platform + ":" + s.media_id, s);

  const videos: (Video & {
    bureau: string | null;
    origin: string;
    engagement: number | null;
    watched: number | null;
    gain7d: number | null;
  })[] = posts.map((p) => {
    const s = latest.get(p.platform + ":" + p.media_id) ?? {};
    const list = snaps.filter(
      (x) => x.platform === p.platform && x.media_id === p.media_id && x.views != null,
    );
    const weekAgo = [...list].reverse().find((x) => Date.parse(x.at) <= now - 7 * DAY) ?? list[0];
    const v: Video = {
      id: p.id,
      platform: p.platform,
      kind: p.kind,
      caption: (p.caption ?? "").slice(0, 600),
      title: p.title ?? null,
      permalink: p.permalink,
      thumb: p.thumb,
      published_at: p.published_at,
      duration_s: num(p.duration_s),
      checked_at: s.at ?? null,
      views: num(s.views),
      reach: num(s.reach),
      likes: num(s.likes),
      comments: num(s.comments),
      shares: num(s.shares),
      saves: num(s.saves),
      avg_watch_ms: num(s.avg_watch_ms),
      total_watch_ms: num(s.total_watch_ms),
      interactions: num(s.interactions),
    };
    return {
      ...v,
      bureau: p.bureau ?? null,
      origin: p.origin ?? "panel",
      engagement: engagementRate(v),
      watched: watchedPct(v),
      gain7d: list.length && v.views != null ? Math.max(0, v.views - (weekAgo?.views ?? 0)) : null,
    };
  });

  const series = dailyCumulative(
    snaps.map(
      (s): Snap => ({
        media: s.platform + ":" + s.media_id,
        at: s.at,
        views: num(s.views),
        likes: num(s.likes),
        comments: num(s.comments),
        shares: num(s.shares),
        saves: num(s.saves),
      }),
    ),
    now - 365 * DAY,
    now,
  );

  const accounts = await db
    .from("social_account_snapshots")
    .select("platform,at,followers,media_count,likes_total,extra")
    .gte("at", new Date(now - 400 * DAY).toISOString())
    .order("at", { ascending: true })
    .limit(2000);
  const accRows = (accounts.data ?? []) as any[];
  const growth = (["instagram", "tiktok"] as Platform[])
    .filter((p) => !f.platform || f.platform === p)
    .map((platform) => {
      const pts = accRows
        .filter((r) => r.platform === platform)
        .map((r) => ({ at: r.at, followers: num(r.followers) }));
      const start = followersAt(pts, f.from);
      const end = followersAt(pts, f.to);
      const lastRow = [...accRows].reverse().find((r) => r.platform === platform);
      return {
        platform,
        start,
        end,
        change: start && end ? end.followers - start.followers : null,
        series: pts.map((p) => ({ day: p.at.slice(0, 10), followers: p.followers })),
        demographics: lastRow?.extra ?? {},
        measuredSince: pts[0]?.at ?? null,
      };
    });

  let baseline: {
    starts_on: string;
    note: string | null;
    followers: Record<string, number>;
  } | null = null;
  if (f.bureau) {
    const b = await db
      .from("social_baselines")
      .select("starts_on,note,followers")
      .eq("bureau", f.bureau)
      .maybeSingle();
    baseline = b.data ?? null;
  }
  const baseAt = baseline ? Date.parse(baseline.starts_on + "T00:00:00Z") : null;

  // Parte atribuible: vistas de sus vídeos sobre el total de vídeos de la cuenta en el periodo.
  let share: { own: number | null; account: number | null; pct: number | null } | null = null;
  if (f.bureau) {
    const all = await loadPosts({ ...f, bureau: null });
    const allSnaps = await loadSnaps(
      all
        .filter((p) => Date.parse(p.published_at) >= f.from && Date.parse(p.published_at) < f.to)
        .map((p) => p.media_id),
      0,
    );
    const last = new Map<string, number>();
    for (const s of allSnaps)
      if (s.views != null) last.set(s.platform + ":" + s.media_id, Number(s.views));
    const account = [...last.values()].reduce((a, b) => a + b, 0) || null;
    const own = totals(inRange(videos, f.from, f.to)).views;
    share = { own, account, pct: own != null && account ? (own / account) * 100 : null };
  }

  const period = inRange(videos, f.from, f.to);
  return {
    at: new Date(now).toISOString(),
    filters: { ...f, from: new Date(f.from).toISOString(), to: new Date(f.to).toISOString() },
    totals: totals(period),
    allTime: totals(videos),
    compare: comparePeriods(videos, f.from, f.to),
    beforeAfter:
      baseAt != null
        ? {
            baseline,
            ...beforeAfter(videos, baseAt),
            followers: growth.map((g) => ({
              platform: g.platform,
              atBase: followersAt(
                g.series.map((s) => ({ at: s.day, followers: s.followers })),
                baseAt,
              ),
              manual: baseline?.followers?.[g.platform] ?? null,
              now: g.end,
            })),
          }
        : null,
    series,
    projection: project(series),
    best: bestTimes(period.length >= 4 ? period : videos),
    formats: formats(period.length ? period : videos),
    topics: topics(videos),
    ranking: [...period].sort((a, b) => (b.views ?? -1) - (a.views ?? -1)).slice(0, 10),
    videos,
    growth,
    share,
    web: f.bureau ? await webViews(f.bureau, f.from, f.to).catch(() => null) : null,
    availability: AVAILABILITY,
    measuredSince: series[0]?.day ?? null,
  };
}

export type AnalyticsReport = Awaited<ReturnType<typeof analyticsReport>>;

/** Publicaciones de las cuentas que todavía no están en el panel (subidas a mano en la app). */
export async function importable(platform: Platform) {
  const known = await db
    .from("social_posts")
    .select("media_id")
    .eq("platform", platform)
    .not("media_id", "is", null)
    .limit(5000);
  const have = new Set((known.data ?? []).map((r: any) => String(r.media_id)));
  if (platform === "instagram") {
    const auth = await instagramToken();
    if (!auth) throw Error("Instagram no está conectado");
    const items: any[] = [];
    let after: string | undefined;
    for (let page = 0; page < 4; page++) {
      const r = await igRecentMedia(auth.token, 50, after);
      items.push(...r.items);
      after = r.next ?? undefined;
      if (!after) break;
    }
    return items
      .filter((m) => !have.has(String(m.id)))
      .map((m) => ({
        id: String(m.id),
        kind:
          m.media_product_type === "REELS"
            ? "reel"
            : m.media_type === "CAROUSEL_ALBUM"
              ? "carousel"
              : m.media_type === "VIDEO"
                ? "reel"
                : "image",
        caption: (m.caption ?? "").slice(0, 300),
        thumb: m.thumbnail_url ?? (m.media_type === "IMAGE" ? m.media_url : null),
        permalink: m.permalink ?? null,
        published_at: m.timestamp,
      }));
  }
  const auth = await tiktokToken();
  if (!auth) throw Error("TikTok no está conectado");
  const items: any[] = [];
  let cursor: number | undefined;
  for (let page = 0; page < 5; page++) {
    const r = await tiktokVideos(auth.token, cursor, 20);
    items.push(...r.items);
    cursor = r.cursor ?? undefined;
    if (!r.more || !cursor) break;
  }
  return items
    .filter((v) => !have.has(String(v.id)))
    .map((v) => ({
      id: String(v.id),
      kind: "tiktok_video",
      caption: (v.title || v.video_description || "").slice(0, 300),
      thumb: v.cover_image_url ?? null,
      permalink: v.share_url ?? null,
      published_at: new Date((v.create_time ?? 0) * 1000).toISOString(),
    }));
}
