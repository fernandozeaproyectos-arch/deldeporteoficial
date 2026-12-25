// Estadísticas de las cuentas propias de DelDeporte, con caché de 10 minutos
// por publicación en social_media_stats para no saturar las APIs.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { igMediaMetrics, isStale, parseMetricList, parseSeries, safeError } from "./core";
import { instagramToken, tiktokToken } from "./accounts.server";
import {
  igAccountInsights,
  igInsights,
  igProfile,
  igPublishingLimit,
  igRecentMedia,
  igStories,
} from "./instagram-api.server";
import { tiktokUser, tiktokVideos } from "./tiktok-api.server";

const db = supabaseAdmin as any;
/** Publicaciones con métricas detalladas por consulta (cada una cuesta 1-2 llamadas). */
const DETAILED = 12;

async function cached(platform: string, ids: string[]) {
  if (!ids.length)
    return new Map<string, { metrics: Record<string, number>; fetched_at: string }>();
  const { data } = await db
    .from("social_media_stats")
    .select("media_id,metrics,fetched_at")
    .eq("platform", platform)
    .in("media_id", ids);
  return new Map<string, any>((data ?? []).map((r: any) => [r.media_id, r]));
}

/** Reels que se muestran con cifras detalladas. */
const REELS = 24;

/**
 * Publicaciones recientes hasta reunir suficientes reels: la cuenta publica
 * muchas fotos de noticias al día y los reels quedan más abajo.
 */
async function recentWithReels(token: string) {
  const items: any[] = [];
  let after: string | undefined;
  for (let page = 0; page < 4; page++) {
    const r = await igRecentMedia(token, page ? 50 : 24, after);
    items.push(...r.items);
    if (items.filter((m) => m.media_product_type === "REELS").length >= REELS || !r.next) break;
    after = r.next;
  }
  return items;
}

export async function instagramOverview(now = Date.now()) {
  const auth = await instagramToken();
  if (!auth) return { connected: false as const };
  const { token, accountId } = auth;
  const [profile, recent, stories, limit, account] = await Promise.all([
    igProfile(token),
    recentWithReels(token),
    igStories(token),
    igPublishingLimit(token),
    igAccountInsights(token, accountId, 28, now),
  ]);

  const media = [...stories.map((s) => ({ ...s, media_product_type: "STORY" })), ...recent];
  const cache = await cached(
    "instagram",
    media.map((m) => String(m.id)),
  );
  const fresh: any[] = [];
  // Cifras detalladas: primero los reels, luego las historias y unas pocas fotos.
  const reels = media.filter((m) => m.media_product_type === "REELS").slice(0, REELS);
  const others = media.filter((m) => m.media_product_type !== "REELS").slice(0, DETAILED);
  const detailed = [...reels, ...others];
  await Promise.all(
    detailed.map(async (m) => {
      const id = String(m.id);
      if (!isStale(cache.get(id)?.fetched_at, now)) return;
      const [base, extra] = igMediaMetrics(m.media_product_type);
      const metrics: Record<string, number> = {};
      for (const list of [base, extra]) {
        try {
          Object.assign(metrics, parseMetricList(await igInsights(token, id, list)));
        } catch {
          /* algunas métricas no existen para publicaciones antiguas */
        }
      }
      const row = {
        platform: "instagram",
        media_id: id,
        metrics,
        fetched_at: new Date(now).toISOString(),
      };
      fresh.push(row);
      cache.set(id, row);
    }),
  );
  if (fresh.length)
    await db.from("social_media_stats").upsert(fresh, { onConflict: "platform,media_id" });

  const totals = parseMetricList(account.totals);
  return {
    connected: true as const,
    profile,
    limit,
    account: {
      totals,
      reach: parseSeries(account.series, "reach"),
      followers: parseSeries(account.followers, "follower_count"),
      errors: account.errors,
    },
    media: media.map((m) => ({
      id: String(m.id),
      type:
        m.media_product_type === "STORY"
          ? "STORY"
          : m.media_product_type === "REELS"
            ? "REELS"
            : m.media_type,
      caption: typeof m.caption === "string" ? m.caption.slice(0, 280) : "",
      thumb: m.thumbnail_url || (m.media_type === "VIDEO" ? null : m.media_url) || null,
      permalink: m.permalink ?? null,
      at: m.timestamp ?? null,
      likes: m.like_count ?? null,
      comments: m.comments_count ?? null,
      metrics: cache.get(String(m.id))?.metrics ?? null,
      fetched_at: cache.get(String(m.id))?.fetched_at ?? null,
    })),
  };
}

export async function tiktokOverview() {
  const auth = await tiktokToken();
  if (!auth) return { connected: false as const };
  const [user, videos] = await Promise.all([
    tiktokUser(auth.token),
    tiktokVideos(auth.token, undefined, 20),
  ]);
  const items = videos.items.map((v) => ({
    id: String(v.id),
    title: (v.title || v.video_description || "").slice(0, 280),
    thumb: v.cover_image_url ?? null,
    permalink: v.share_url ?? null,
    at: typeof v.create_time === "number" ? new Date(v.create_time * 1000).toISOString() : null,
    duration: v.duration ?? null,
    views: v.view_count ?? null,
    likes: v.like_count ?? null,
    comments: v.comment_count ?? null,
    shares: v.share_count ?? null,
  }));
  const sum = (k: "views" | "likes" | "comments" | "shares") =>
    items.reduce((a, v) => a + (v[k] ?? 0), 0);
  return {
    connected: true as const,
    profile: user,
    recent: {
      videos: items.length,
      views: sum("views"),
      likes: sum("likes"),
      comments: sum("comments"),
      shares: sum("shares"),
    },
    videos: items,
    more: videos.more,
  };
}

export async function safely<T>(fn: () => Promise<T>) {
  try {
    return { ok: true as const, data: await fn() };
  } catch (e) {
    return { ok: false as const, error: safeError(e) };
  }
}
