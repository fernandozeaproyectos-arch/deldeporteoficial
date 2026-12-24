// Vídeos publicados en las redes de DelDeporte asignados a un corresponsal,
// con lecturas periódicas de sus cifras para ver cómo progresan.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { instagramToken, tiktokToken } from "./accounts.server";
import { igGet, igInsights } from "./instagram-api.server";
import { tiktokQueryVideos } from "./tiktok-api.server";
import { parseMetricList } from "./core";
import { downsample, gainSince, snapshotDue, type Point, type Snapshot } from "./progress";

const db = supabaseAdmin as any;
const DAY = 86_400_000;

type PostRow = {
  id: string;
  platform: "instagram" | "tiktok";
  kind: string;
  caption: string;
  media_id: string;
  permalink: string | null;
  thumb: string | null;
  published_at: string;
};

export type BureauVideo = {
  id: string;
  platform: "instagram" | "tiktok";
  kind: string;
  caption: string;
  permalink: string | null;
  thumb: string | null;
  published_at: string;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  gain1h: number | null;
  gain24h: number | null;
  checked_at: string | null;
  series: Point[];
};

export type BureauVideoReport = {
  videos: BureauVideo[];
  totals: {
    videos: number;
    views: number;
    gain24h: number;
    likes: number;
    comments: number;
    shares: number;
  };
  errors: string[];
};

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

async function latest(rows: PostRow[]) {
  const map = new Map<string, string>();
  if (!rows.length) return map;
  const { data } = await db
    .from("social_metric_snapshots")
    .select("platform,media_id,at")
    .in(
      "media_id",
      rows.map((r) => r.media_id),
    )
    .gte("at", new Date(Date.now() - 2 * DAY).toISOString())
    .order("at", { ascending: false })
    .limit(1000);
  for (const s of data ?? []) {
    const k = s.platform + ":" + s.media_id;
    if (!map.has(k)) map.set(k, s.at);
  }
  return map;
}

/** Toma lecturas nuevas de las publicaciones que lo necesiten. Devuelve errores legibles. */
export async function takeSnapshots(rows: PostRow[], opts: { force?: boolean; max?: number } = {}) {
  const now = Date.now();
  const last = await latest(rows);
  const due = rows
    .filter((r) => snapshotDue(last.get(r.platform + ":" + r.media_id), now, opts.force))
    .slice(0, opts.max ?? 25);
  const errors: string[] = [];
  const out: any[] = [];
  const at = new Date(now).toISOString();

  const ig = due.filter((r) => r.platform === "instagram");
  if (ig.length) {
    try {
      const auth = await instagramToken();
      if (!auth) throw Error("Instagram no está conectado");
      await Promise.all(
        ig.map(async (r) => {
          try {
            const m = parseMetricList(
              await igInsights(auth.token, r.media_id, "views,reach,likes,comments,shares,saved"),
            );
            // Tiempo de reproducción y total de interacciones: solo existen en reels.
            if (r.kind === "reel")
              try {
                Object.assign(
                  m,
                  parseMetricList(
                    await igInsights(
                      auth.token,
                      r.media_id,
                      "ig_reels_avg_watch_time,ig_reels_video_view_total_time,total_interactions",
                    ),
                  ),
                );
              } catch {
                /* Instagram no da estas métricas para todas las publicaciones */
              }
            out.push({
              platform: "instagram",
              media_id: r.media_id,
              at,
              views: n(m.views),
              reach: n(m.reach),
              likes: n(m.likes),
              comments: n(m.comments),
              shares: n(m.shares),
              saves: n(m.saved),
              ...(r.kind === "reel"
                ? {
                    avg_watch_ms: n(m.ig_reels_avg_watch_time),
                    total_watch_ms: n(m.ig_reels_video_view_total_time),
                    interactions: n(m.total_interactions),
                  }
                : {}),
            });
            if (!r.thumb) {
              const info = await igGet(r.media_id, auth.token, {
                fields: "thumbnail_url,media_url,media_type",
              });
              const t =
                info.json?.thumbnail_url ||
                (info.json?.media_type === "IMAGE" ? info.json?.media_url : null);
              if (t) await db.from("social_posts").update({ thumb: t }).eq("id", r.id);
            }
          } catch {
            /* una publicación sin datos no detiene las demás */
          }
        }),
      );
    } catch (e) {
      errors.push("Instagram: " + (e instanceof Error ? e.message : "sin respuesta"));
    }
  }

  const tt = due.filter((r) => r.platform === "tiktok");
  if (tt.length) {
    try {
      const auth = await tiktokToken();
      if (!auth) throw Error("TikTok no está conectado");
      for (let i = 0; i < tt.length; i += 20) {
        const batch = tt.slice(i, i + 20);
        const videos = await tiktokQueryVideos(
          auth.token,
          batch.map((r) => r.media_id),
        );
        for (const v of videos) {
          const r = batch.find((b) => b.media_id === String(v.id));
          if (!r) continue;
          out.push({
            platform: "tiktok",
            media_id: r.media_id,
            at,
            views: n(v.view_count),
            reach: null,
            likes: n(v.like_count),
            comments: n(v.comment_count),
            shares: n(v.share_count),
            saves: null,
          });
          if (typeof v.duration === "number")
            await db
              .from("social_posts")
              .update({ duration_s: v.duration })
              .eq("id", r.id)
              .is("duration_s", null);
          if (v.cover_image_url && v.cover_image_url !== r.thumb)
            await db.from("social_posts").update({ thumb: v.cover_image_url }).eq("id", r.id);
        }
      }
    } catch (e) {
      errors.push("TikTok: " + (e instanceof Error ? e.message : "sin respuesta"));
    }
  }
  if (out.length) {
    const saved = await db.from("social_metric_snapshots").insert(out);
    // Sin la migración del Studio todavía no existen las columnas nuevas.
    if (saved.error)
      await db
        .from("social_metric_snapshots")
        .insert(out.map(({ avg_watch_ms, total_watch_ms, interactions, ...rest }) => rest));
  }
  return errors;
}

const POST_FIELDS = "id,platform,kind,caption,media_id,permalink,thumb,published_at";

async function postsOf(bureau: string) {
  const { data, error } = await db
    .from("social_posts")
    .select(POST_FIELDS)
    .eq("bureau", bureau)
    .eq("status", "published")
    .not("media_id", "is", null)
    .order("published_at", { ascending: false })
    .limit(60);
  if (error) throw Error("No se pudieron consultar tus vídeos en redes");
  return (data ?? []) as PostRow[];
}

export async function bureauVideoReport(bureau: string, force = false): Promise<BureauVideoReport> {
  let rows = await postsOf(bureau);
  // Lecturas para los vídeos de los últimos 30 días (los antiguos casi no cambian).
  const recent = rows.filter((r) => Date.now() - Date.parse(r.published_at) < 30 * DAY);
  const errors = await takeSnapshots(recent.length ? recent : rows.slice(0, 5), { force });
  if (rows.some((r) => !r.thumb)) rows = await postsOf(bureau);

  const now = Date.now();
  const snaps = new Map<string, Snapshot[]>();
  if (rows.length) {
    const { data } = await db
      .from("social_metric_snapshots")
      .select("platform,media_id,at,views,likes,comments,shares")
      .in(
        "media_id",
        rows.map((r) => r.media_id),
      )
      .gte("at", new Date(now - 30 * DAY).toISOString())
      .order("at", { ascending: true })
      .limit(10000);
    for (const s of data ?? []) {
      const k = s.platform + ":" + s.media_id;
      if (!snaps.has(k)) snaps.set(k, []);
      snaps.get(k)!.push(s);
    }
  }

  const videos: BureauVideo[] = rows.map((r) => {
    const list = snaps.get(r.platform + ":" + r.media_id) ?? [];
    const lastS = list[list.length - 1];
    return {
      id: r.id,
      platform: r.platform,
      kind: r.kind,
      caption: (r.caption ?? "").slice(0, 200),
      permalink: r.permalink,
      thumb: r.thumb,
      published_at: r.published_at,
      views: lastS?.views ?? null,
      likes: lastS?.likes ?? null,
      comments: lastS?.comments ?? null,
      shares: lastS?.shares ?? null,
      gain1h: gainSince(list, 3600_000, now),
      gain24h: gainSince(list, DAY, now),
      checked_at: lastS?.at ?? null,
      series: downsample(list, 60),
    };
  });
  const sum = (k: "views" | "likes" | "comments" | "shares" | "gain24h") =>
    videos.reduce((a, v) => a + (v[k] ?? 0), 0);
  return {
    videos,
    totals: {
      videos: videos.length,
      views: sum("views"),
      gain24h: sum("gain24h"),
      likes: sum("likes"),
      comments: sum("comments"),
      shares: sum("shares"),
    },
    errors,
  };
}

/** Para el cron: lecturas de los vídeos asignados publicados en los últimos 30 días. */
export async function snapshotAssigned(max = 20) {
  // Todas las publicaciones recientes (con o sin corresponsal) para tener histórico
  // también de las cuentas completas; las lecturas siguen siendo cada 15 minutos.
  const { data } = await db
    .from("social_posts")
    .select(POST_FIELDS)
    .eq("status", "published")
    .not("media_id", "is", null)
    .gte("published_at", new Date(Date.now() - 30 * DAY).toISOString())
    .order("published_at", { ascending: false })
    .limit(200);
  if (!data?.length) return 0;
  await takeSnapshots(data as PostRow[], { max });
  return data.length;
}
