import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getIgAccessToken } from "./ig-token.server";
import { parseInsights, stale, type SocialStat } from "./stats";

const IG_GRAPH = "https://graph.instagram.com/v23.0";
const db = supabaseAdmin as any;
const MAX_REFRESH = 30;

async function graph(path: string, token: string) {
  const res = await fetch(`${IG_GRAPH}/${path}&access_token=${encodeURIComponent(token)}`, {
    signal: AbortSignal.timeout(8000),
  });
  // Never log Meta's body: it may echo request parameters.
  if (!res.ok) {
    await res.body?.cancel();
    throw Error(`IG ${res.status}`);
  }
  return res.json();
}

/** Lee likes/comentarios (permiso básico) y, si el token lo permite, las métricas de alcance. */
async function readMedia(mediaId: string, token: string) {
  const id = encodeURIComponent(mediaId);
  const base = await graph(`${id}?fields=permalink,like_count,comments_count`, token);
  const row = {
    permalink: typeof base.permalink === "string" ? base.permalink : null,
    likes: typeof base.like_count === "number" ? base.like_count : null,
    comments: typeof base.comments_count === "number" ? base.comments_count : null,
    views: null as number | null,
    reach: null as number | null,
    shares: null as number | null,
    saved: null as number | null,
    error: null as string | null,
  };
  try {
    const ins = parseInsights(
      await graph(`${id}/insights?metric=views,reach,shares,saved`, token),
    );
    Object.assign(row, ins);
  } catch {
    row.error = "insights";
  }
  return row;
}

/**
 * Devuelve las métricas de Instagram (cuenta de DelDeporte) de las piezas dadas.
 * Usa la caché de social_stats y solo vuelve a consultar Meta cuando la lectura
 * tiene más de 10 minutos.
 */
export async function instagramStats(articleIds: string[], now = Date.now()) {
  const out = new Map<string, SocialStat>();
  if (!articleIds.length) return out;
  const [posts, cached] = await Promise.all([
    db
      .from("ig_posts")
      .select("article_id,ig_media_id")
      .in("article_id", articleIds)
      .eq("status", "published")
      .not("ig_media_id", "is", null),
    db.from("social_stats").select("*").eq("platform", "instagram").in("article", articleIds),
  ]);
  if (posts.error || cached.error) throw Error("No se pudieron leer las métricas de Instagram");
  const cache = new Map<string, any>(cached.data.map((r: any) => [r.article, r]));
  const due = (posts.data as { article_id: string; ig_media_id: string }[])
    .filter((p) => {
      const c = cache.get(p.article_id);
      return !c || c.media_id !== p.ig_media_id || stale(c.fetched_at, now);
    })
    .slice(0, MAX_REFRESH);
  const token = due.length ? await getIgAccessToken() : null;
  if (token) {
    const fresh: any[] = [];
    for (let i = 0; i < due.length; i += 5) {
      const batch = await Promise.all(
        due.slice(i, i + 5).map(async (p) => {
          const at = new Date(now).toISOString();
          try {
            const m = await readMedia(p.ig_media_id, token);
            return { article: p.article_id, platform: "instagram", media_id: p.ig_media_id, fetched_at: at, ...m };
          } catch {
            const prev = cache.get(p.article_id);
            // Keep the last good numbers and only mark the failure.
            return {
              ...(prev ?? { permalink: null, views: null, reach: null, likes: null, comments: null, shares: null, saved: null }),
              article: p.article_id,
              platform: "instagram",
              media_id: p.ig_media_id,
              fetched_at: at,
              error: "unavailable",
            };
          }
        }),
      );
      fresh.push(...batch);
    }
    if (fresh.length) {
      const saved = await db.from("social_stats").upsert(fresh, { onConflict: "article,platform" });
      if (saved.error) console.error("[stats] cache write failed");
      for (const r of fresh) cache.set(r.article, r);
    }
  }
  for (const p of posts.data as { article_id: string }[]) {
    const c = cache.get(p.article_id);
    if (c)
      out.set(p.article_id, {
        permalink: c.permalink,
        views: c.views,
        reach: c.reach,
        likes: c.likes,
        comments: c.comments,
        shares: c.shares,
        saved: c.saved,
        fetched_at: c.fetched_at,
        error: c.error,
      });
  }
  return out;
}
