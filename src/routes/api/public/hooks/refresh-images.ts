import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  findRealNewsImage,
  needsArticleImageRefresh,
  sanitizeArticleImageUrl,
  titleToImageQuery,
} from "@/lib/news-images.server";

async function refreshAll(onlyMissing: boolean) {
  const { data: rows, error } = await supabaseAdmin
    .from("articles")
    .select("id, title, category, image_url");
  if (error) return { ok: false, error: error.message };
  const updated: string[] = [];
  const failed: string[] = [];
  for (const r of rows ?? []) {
    const current = sanitizeArticleImageUrl(r.image_url);
    if (onlyMissing && current) continue;
    if (!onlyMissing && current && !needsArticleImageRefresh(r.image_url)) continue;

    const q = titleToImageQuery(r.title, r.category);
    const img = await findRealNewsImage(q);
    if (!img) {
      if (current !== null) {
        const { error: uerr } = await supabaseAdmin
          .from("articles")
          .update({ image_url: null })
          .eq("id", r.id);
        if (!uerr) updated.push(r.id);
        else failed.push(r.id);
        continue;
      }
      failed.push(r.id);
      continue;
    }
    const { error: uerr } = await supabaseAdmin
      .from("articles")
      .update({ image_url: img })
      .eq("id", r.id);
    if (!uerr) updated.push(r.id);
  }
  return { ok: true, updated: updated.length, failed: failed.length, total: rows?.length ?? 0 };
}

export const Route = createFileRoute("/api/public/hooks/refresh-images")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const onlyMissing = url.searchParams.get("missing") === "1";
        const result = await refreshAll(onlyMissing);
        return Response.json(result);
      },
    },
  },
});
