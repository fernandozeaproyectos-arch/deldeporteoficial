// Directos de corresponsales activos ahora mismo, para el aviso fijo de toda la web.
// Mismos filtros que el directorio público (publicado, aprobado, confirmado y sin vencer).
import { createServerFn } from "@tanstack/react-start";

export type LiveNow = {
  bureau: string;
  name: string;
  title: string;
  youtube: boolean;
  href?: string;
};

export const liveNow = createServerFn({ method: "GET" }).handler(async (): Promise<LiveNow[]> => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tablas sin tipos generados
  const db = supabaseAdmin as any;
  const now = new Date().toISOString();
  const { data, error } = await db
    .from("articles")
    .select(
      "title,bureau_stories!inner(bureau,stream,confirmed,begins,ends_at,simulcast,live_source)",
    )
    .eq("content_origin", "correspondent")
    .eq("is_original", true)
    .eq("status", "published")
    .lte("published_at", now)
    .not("approved_at", "is", null)
    .eq("bureau_stories.stream", "En vivo")
    .eq("bureau_stories.confirmed", true)
    .lte("bureau_stories.begins", now)
    .gt("bureau_stories.ends_at", now)
    .limit(5);
  // Directos emitidos con Restream (YouTube + TikTok), detectados con su API.
  const { activeLives, syncAll } = await import("@/lib/restream.server");
  await syncAll().catch(() => null);
  const restream = await activeLives();
  if (restream.length) {
    const { data: people } = await db
      .from("bureaus")
      .select("slug,name")
      .in(
        "slug",
        restream.map((l) => l.bureau),
      )
      .eq("visible", true);
    const names = new Map(
      (people ?? []).map((p: { slug: string; name: string }) => [p.slug, p.name]),
    );
    const found = restream
      .filter((l) => names.has(l.bureau))
      .map((l) => ({
        bureau: l.bureau,
        name: names.get(l.bureau) as string,
        title: l.title || "Directo",
        youtube: !!l.youtube_url,
        href: `/directo/${l.bureau}`,
      }));
    if (found.length) return found;
  }
  if (error || !data?.length) return [];
  const slugs = [
    ...new Set(data.map((a: { bureau_stories: { bureau: string } }) => a.bureau_stories.bureau)),
  ];
  const { data: people } = await db
    .from("bureaus")
    .select("slug,name")
    .in("slug", slugs)
    .eq("visible", true);
  const names = new Map(
    (people ?? []).map((p: { slug: string; name: string }) => [p.slug, p.name]),
  );
  return data
    .filter((a: { bureau_stories: { bureau: string } }) => names.has(a.bureau_stories.bureau))
    .map(
      (a: {
        title: string;
        bureau_stories: { bureau: string; simulcast: string | null; live_source: string | null };
      }) => ({
        bureau: a.bureau_stories.bureau,
        name: names.get(a.bureau_stories.bureau) as string,
        title: a.title,
        youtube: !!a.bureau_stories.simulcast || !!a.bureau_stories.live_source?.startsWith("yt"),
      }),
    );
});
