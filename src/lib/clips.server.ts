import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { clipTitle, type Clip } from "./clips";

const db = supabaseAdmin as any;

/** Reels de Instagram ya publicados desde el panel (con su archivo en Storage). */
export async function listClips(limit = 48): Promise<Clip[]> {
  const { data, error } = await db
    .from("social_posts")
    .select("id,group_id,title,caption,thumb,permalink,published_at,bureau,media")
    .eq("platform", "instagram")
    .eq("kind", "reel")
    .eq("status", "published")
    .eq("origin", "panel")
    .not("published_at", "is", null)
    .order("published_at", { ascending: false })
    .limit(limit * 2);
  if (error) throw error;
  const rows = (data ?? []).filter((r: any) => Array.isArray(r.media) && r.media[0]?.path);
  const slugs = [...new Set(rows.map((r: any) => r.bureau).filter(Boolean))];
  const { data: bs } = slugs.length
    ? await db.from("bureaus").select("slug,name,visible").in("slug", slugs)
    : { data: [] };
  const bureaus = new Map((bs ?? []).map((b: any) => [b.slug, b]));
  const seen = new Set<string>();
  const out: Clip[] = [];
  for (const r of rows) {
    const key = r.group_id ?? r.id;
    if (seen.has(key)) continue;
    seen.add(key);
    const b: any = r.bureau ? bureaus.get(r.bureau) : null;
    if (b && b.visible === false) continue;
    out.push({
      id: r.id,
      title: clipTitle(r),
      caption: r.caption ?? "",
      publishedAt: r.published_at,
      permalink: r.permalink ?? null,
      thumb: r.thumb ?? null,
      bureau: b ? { slug: b.slug, name: b.name } : null,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** Enlace firmado del vídeo de un clip publicado (o null si no es público). */
export async function clipVideoUrl(id: string) {
  const { data: r } = await db
    .from("social_posts")
    .select("media,status,platform,kind,origin")
    .eq("id", id)
    .maybeSingle();
  if (!r || r.status !== "published" || r.platform !== "instagram" || r.kind !== "reel" || r.origin !== "panel") return null;
  const m = Array.isArray(r.media) ? r.media[0] : null;
  if (!m?.path || !["social-media", "dispatch-media"].includes(m.bucket)) return null;
  const { data } = await db.storage.from(m.bucket).createSignedUrl(m.path, 4500);
  return data?.signedUrl ?? null;
}
