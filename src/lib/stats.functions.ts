import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { allowed } from "./editorial-access";
import {
  dailySeries,
  madridDay,
  STATS_DAYS,
  summarize,
  videoOf,
  webViews,
  type StatItem,
  type StatsReport,
} from "./stats";

/** Contador anónimo de vistas de piezas de corresponsal. Solo suma; no devuelve datos. */
export const trackView = createServerFn({ method: "POST" })
  .validator((v: unknown) => z.string().uuid().parse(v))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const r = await (supabaseAdmin as any).rpc("count_story_view", { item: data });
    if (r.error) console.error("[stats] view not counted");
    return null;
  });

/**
 * Estadísticas de un corresponsal. El corresponsal solo ve las suyas; un
 * administrador puede consultar cualquier firma indicando su identificador.
 */
export const correspondentStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        bureau: z
          .string()
          .regex(/^[a-z0-9][a-z0-9-]{1,79}$/)
          .optional(),
      })
      .strict()
      .parse(v ?? {}),
  )
  .handler(async ({ context, data }): Promise<StatsReport> => {
    if (!context.userId) throw Error("Forbidden");
    const ctx = context as any;
    const roles = await ctx.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    const list: string[] = (roles.data ?? []).map((r: { role: string }) => r.role);
    if (roles.error) throw Error("Forbidden");
    const admin = allowed(list, "roles"),
      contributor = allowed(list, "submission");
    if (!admin && !contributor) throw Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    let q = db.from("bureaus").select("slug,name,account,instagram,tiktok,youtube");
    q = contributor
      ? q.eq("account", context.userId)
      : data.bureau
        ? q.eq("slug", data.bureau)
        : q.order("name");
    const people = await q.limit(1);
    if (people.error) throw Error("No se pudo consultar el perfil");
    const person = people.data?.[0];
    if (!person) throw Error("Falta vincular tu perfil de corresponsal");

    const tagged = await db
      .from("bureau_stories")
      .select("article")
      .eq("bureau", person.slug)
      .limit(500);
    if (tagged.error) throw Error("No se pudieron consultar tus piezas");
    const ids: string[] = tagged.data.map((r: { article: string }) => r.article);
    const owner = [
      person.account ? "author_id.eq." + person.account : "",
      ids.length ? "id.in.(" + ids.join(",") + ")" : "",
    ].filter(Boolean);
    const now = Date.now();
    const options = admin
      ? ((await db.from("bureaus").select("slug,name").order("name")).data ?? [])
      : undefined;
    const empty = {
      options,
      bureau: {
        slug: person.slug,
        name: person.name,
        instagram: person.instagram,
        tiktok: person.tiktok,
        youtube: person.youtube,
      },
      at: new Date(now).toISOString(),
    };
    if (!owner.length)
      return { ...empty, totals: summarize([]), daily: dailySeries([], now), items: [] };

    const articles = await db
      .from("articles")
      .select("id,slug,title,published_at,video_url,bureau_stories(kind,topic)")
      .eq("content_origin", "correspondent")
      .eq("is_original", true)
      .eq("status", "published")
      .lte("published_at", new Date(now).toISOString())
      .or(owner.join(","))
      .order("published_at", { ascending: false })
      .limit(250);
    if (articles.error) throw Error("No se pudieron consultar tus piezas");
    const rows = articles.data as any[];
    const articleIds = rows.map((a) => a.id);

    const [views, instagram] = await Promise.all([
      articleIds.length
        ? db.from("article_views").select("article,day,views").in("article", articleIds)
        : { data: [], error: null },
      import("./social-stats.server").then((m) =>
        m.instagramStats(articleIds, now).catch(() => new Map()),
      ),
    ]);
    if (views.error) throw Error("No se pudieron consultar las visitas");
    const perArticle = webViews(views.data, now);
    const since = madridDay(now - (STATS_DAYS - 1) * 86_400_000);

    const items: StatItem[] = rows.map((a) => {
      const story = Array.isArray(a.bureau_stories) ? a.bureau_stories[0] : a.bureau_stories;
      return {
        id: a.id,
        slug: a.slug,
        title: a.title,
        published_at: a.published_at,
        kind: story?.kind === "Vídeo" && story?.topic ? story.topic : story?.kind || "Artículo",
        video: videoOf(a.video_url),
        web: perArticle.get(a.id) ?? { total: 0, week: 0, today: 0 },
        instagram: instagram.get(a.id) ?? null,
      };
    });
    return {
      ...empty,
      totals: summarize(items),
      daily: dailySeries(
        (views.data as { day: string; views: number }[]).filter((r) => r.day >= since),
        now,
      ),
      items,
    };
  });

/**
 * Vídeos del corresponsal publicados en el Instagram y el TikTok de DelDeporte,
 * con la evolución de sus vistas. Un administrador puede consultar cualquier firma.
 */
export const correspondentVideos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        bureau: z
          .string()
          .regex(/^[a-z0-9][a-z0-9-]{1,79}$/)
          .optional(),
        force: z.boolean().optional(),
      })
      .strict()
      .parse(v ?? {}),
  )
  .handler(async ({ context, data }) => {
    if (!context.userId) throw Error("Forbidden");
    const ctx = context as any;
    const roles = await ctx.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    if (roles.error) throw Error("Forbidden");
    const list: string[] = (roles.data ?? []).map((r: { role: string }) => r.role);
    const admin = allowed(list, "roles") || allowed(list, "instagram"),
      contributor = allowed(list, "submission");
    if (!admin && !contributor) throw Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    let q = db.from("bureaus").select("slug");
    q =
      contributor && !admin
        ? q.eq("account", context.userId)
        : data.bureau
          ? q.eq("slug", data.bureau)
          : q.order("name");
    const people = await q.limit(1);
    const slug = people.data?.[0]?.slug;
    if (!slug) throw Error("Falta vincular tu perfil de corresponsal");
    const { bureauVideoReport } = await import("./social/bureau-stats.server");
    return { bureau: slug as string, ...(await bureauVideoReport(slug, !!data.force)) };
  });
