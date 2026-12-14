import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAction } from "./editorial-access";
export const growthSnapshot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "roles");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const now = Date.now();
    const articles = () =>
      db
        .from("articles")
        .select("id", { head: true, count: "exact" })
        .eq("status", "published")
        .lte("published_at", new Date(now).toISOString());
    const cutoff = new Date(now - 48 * 3600000).toISOString();
    const news = () => articles().eq("is_archive_recovery", false).gte("published_at", cutoff);
    const [total, recent, original, rights, rss] = await Promise.all([
      articles(),
      news(),
      articles()
        .eq("content_origin", "correspondent")
        .not("approved_at", "is", null)
        .eq("is_original", true),
      news().eq("content_origin", "automated").is("image_license", null),
      db
        .from("news_run_log")
        .select("id", { head: true, count: "exact" })
        .eq("outcome", "interrumpido")
        .gte("started_at", new Date(now - 86400000).toISOString()),
    ]);
    if ([total, recent, original, rights, rss].some((r) => r.error || r.count === null))
      throw Error("No se pudieron verificar las cifras");
    return {
      total: total.count!,
      recent: recent.count!,
      original: original.count!,
      rights: rights.count!,
      rss: rss.count!,
      at: new Date(now).toISOString(),
      ga: !!process.env.GA_MEASUREMENT_ID,
      google: !!process.env.GOOGLE_SITE_VERIFICATION,
      bing: !!process.env.BING_SITE_VERIFICATION,
    };
  });
