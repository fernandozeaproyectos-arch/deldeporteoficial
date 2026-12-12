import { PUBLIC_ARTICLE_FIELDS } from "./articles.functions";
import { createServerFn } from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { ArticleRow } from "./articles.functions";
import { sanitizeArticleImageUrl } from "./news-images.server";
import { buildIssue, currentMonth, monthLabel, monthRange } from "./magazine.server";
import { isValidSourceUrl, reviewHeadline } from "./content-quality";

export const getMagazineIssue = createServerFn({ method: "GET" })
  .inputValidator((d: { month?: string }) => d)
  .handler(async ({ data }) => {
    const month = /^\d{4}-\d{2}$/.test(data.month ?? "") ? data.month! : currentMonth();
    const { from, to } = monthRange(month);

    // La revista NO toma las notas más recientes: sólo las marcadas como
    // destacadas, publicadas, con titular válido y con fuente original.
    const { data: rows, error } = await supabaseAdmin
      .from("articles")
      .select(PUBLIC_ARTICLE_FIELDS)
      .eq("status", "published")
      .eq("featured", true)
      .gte("published_at", from)
      .lt("published_at", to)
      .order("published_at", { ascending: false })
      .limit(80);

    if (error) console.error("getMagazineIssue error", error);

    const articles = (rows ?? [])
      .filter((r: any) => reviewHeadline(String(r.title ?? "")).ok)
      .filter((r: any) => isValidSourceUrl(r.source_url))
      .map((r: any) => ({
        ...r,
        image_url: sanitizeArticleImageUrl(r.image_url),
      })) as ArticleRow[];

    // Available months (last 12 with content)
    const { data: allDates } = await supabaseAdmin
      .from("articles")
      .select("published_at")
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(600);

    const set = new Set<string>();
    for (const r of allDates ?? []) {
      const d = new Date(r.published_at as string);
      set.add(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
    }
    set.add(month);
    const months = [...set]
      .sort()
      .reverse()
      .slice(0, 12)
      .map((m) => ({ value: m, label: monthLabel(m) }));

    return { issue: buildIssue(month, articles), months };
  });
