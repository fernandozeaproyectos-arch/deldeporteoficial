// Publicación automática en Instagram (post + historia). Elige entre las noticias
// de las últimas horas la más popular que pase los filtros; ?dry / la vista previa
// del panel devuelven la selección y el motivo de cada descarte sin publicar.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getIgAccessToken } from "@/lib/ig-token.server";
import { writeInstagramPost } from "@/lib/ig-post-writer.server";
import { publishToInstagram } from "@/lib/instagram.server";
import { coverUrlForSlug, storyUrlForSlug } from "@/lib/ig-cover.server";
import { reviewArticleQuality, reviewCaptionQuality, issuesToText } from "@/lib/content-quality";
import {
  IG_WINDOW_HOURS,
  rumorLabel,
  sameStory,
  scoreForInstagram,
  igTier,
  plain,
  type IgCandidate,
} from "@/lib/ig-selection";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tablas sin tipos generados
const db = supabaseAdmin as any;

export type IgDecision = {
  slug: string;
  title: string;
  score: number;
  reasons: string[];
  decision: "publicar" | "publicada" | "descartada";
  why?: string;
  caption?: string;
  error?: string;
  ig_media_id?: string;
};

export async function runAutoInstagram({ limit, dry }: { limit: number; dry: boolean }) {
  const since = new Date(Date.now() - IG_WINDOW_HOURS * 3600_000).toISOString();
  const { data: rows } = await db
    .from("articles")
    .select(
      "id, slug, title, excerpt, content, category, image_url, source, article_type, is_original, content_origin, published_at",
    )
    // Solo notas importadas: las propias y las de corresponsales salen a Instagram por
    // decisión editorial (casilla del editor o cola del panel), nunca solas.
    .eq("is_original", false)
    // Las previas de Analytics ya salen en Instagram como pieza «Duelo».
    .not("slug", "like", "previa-%")
    .eq("status", "published")
    .not("image_url", "is", null)
    .gte("published_at", since)
    .order("published_at", { ascending: false })
    .limit(80);
  const list = (rows ?? []) as (IgCandidate & { content: string; category: string | null })[];

  const ids = list.map((r) => String(r.id));
  const { data: states } = await db
    .from("ig_posts")
    .select("article_id, status, caption")
    .in("article_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  const state = new Map<string, { status: string; caption: string | null }>(
    ((states ?? []) as { article_id: string; status: string; caption: string | null }[]).map(
      (s) => [String(s.article_id), s],
    ),
  );
  // Titulares ya enviados en las últimas 24 h, para no repetir la misma noticia.
  const { data: recent } = await db
    .from("ig_posts")
    .select("article_id")
    .eq("status", "published")
    .gte("posted_at", new Date(Date.now() - 24 * 3600_000).toISOString())
    .limit(60);
  const recentIds = ((recent ?? []) as { article_id: string }[]).map((r) => r.article_id);
  const { data: recentTitles } = recentIds.length
    ? await db.from("articles").select("title").in("id", recentIds)
    : { data: [] };
  const sent: string[] = ((recentTitles ?? []) as { title: string }[])
    .map((r) => r.title)
    .filter(Boolean);

  const token = dry ? null : await getIgAccessToken();
  if (!dry && !token)
    return { ok: false, error: "Falta el token de Instagram", decisions: [] as IgDecision[] };

  // Cuántos medios distintos cuentan la misma noticia (para la última hora fuera de prioridades).
  const coverage = (r: IgCandidate) =>
    new Set(
      list
        .filter((o) => sameStory(String(o.title), String(r.title)))
        .map((o) => plain(String(o.source ?? "").split("·")[0] ?? "") || String(o.id)),
    ).size;
  const ranked = list
    .map((r) => ({ row: r, s: scoreForInstagram(r, Date.now(), coverage(r)), tier: igTier(r) }))
    .sort((a, b) => b.tier - a.tier || b.s.score - a.s.score);

  const decisions: IgDecision[] = [];
  let chosen = 0;
  for (const { row, s } of ranked) {
    const base = {
      slug: String(row.slug),
      title: String(row.title),
      score: s.score,
      reasons: s.reasons,
    };
    const st = state.get(String(row.id));
    if (st?.status === "published") {
      decisions.push({ ...base, decision: "publicada", why: "Ya está en Instagram" });
      continue;
    }
    if (st?.status === "skipped") {
      decisions.push({ ...base, decision: "descartada", why: "Omitida en el panel" });
      continue;
    }
    if (s.blocked) {
      decisions.push({ ...base, decision: "descartada", why: s.blocked });
      continue;
    }
    const dup = sent.find((t) => sameStory(t, String(row.title)));
    if (dup) {
      decisions.push({
        ...base,
        decision: "descartada",
        why: `Misma noticia ya publicada: «${dup.slice(0, 70)}»`,
      });
      continue;
    }
    if (chosen >= limit) {
      decisions.push({
        ...base,
        decision: "descartada",
        why: "Espera turno: hay otras con más puntos",
      });
      continue;
    }
    const quality = reviewArticleQuality({
      title: String(row.title ?? ""),
      excerpt: String(row.excerpt ?? ""),
      content: String(row.content ?? ""),
    });
    if (!quality.ok) {
      decisions.push({
        ...base,
        decision: "descartada",
        why: `Calidad: ${issuesToText(quality.issues)}`,
      });
      continue;
    }
    const post = writeInstagramPost({
      title: quality.clean.title,
      excerpt: quality.clean.excerpt,
      content: quality.clean.content,
      category: String(row.category ?? "historias"),
      slug: String(row.slug ?? ""),
    });
    const draft = st?.caption?.trim() ? st.caption.trim() : post.caption;
    const check = reviewCaptionQuality(draft, quality.clean.title);
    if (!check.ok) {
      decisions.push({
        ...base,
        decision: "descartada",
        why: `Texto del post: ${issuesToText(check.issues)}`,
      });
      continue;
    }
    const caption = s.rumor ? rumorLabel(check.clean, row.source) : check.clean;
    chosen += 1;
    sent.push(String(row.title));
    if (dry) {
      decisions.push({ ...base, decision: "publicar", caption });
      continue;
    }
    const { nextCoverVariant } = await import("@/lib/ig-variant.server");
    const coverUrl = coverUrlForSlug(String(row.slug), undefined, await nextCoverVariant());
    const storyUrl = storyUrlForSlug(String(row.slug));
    try {
      const mediaId = await publishToInstagram(token!, coverUrl, caption, {
        storyImageUrl: storyUrl,
      });
      await db.from("ig_posts").upsert(
        {
          article_id: row.id,
          ig_media_id: mediaId,
          caption,
          image_url: coverUrl,
          status: "published",
          error: null,
          posted_at: new Date().toISOString(),
        },
        { onConflict: "article_id" },
      );
      decisions.push({ ...base, decision: "publicar", caption, ig_media_id: mediaId });
    } catch (e) {
      const message = (e as Error).message;
      await db.from("ig_posts").upsert(
        {
          article_id: row.id,
          caption,
          image_url: coverUrl,
          status: "error",
          error: message.slice(0, 500),
        },
        { onConflict: "article_id" },
      );
      decisions.push({
        ...base,
        decision: "descartada",
        why: "Error de Instagram",
        error: message.slice(0, 200),
      });
    }
  }
  return { ok: true, dry, decisions };
}
