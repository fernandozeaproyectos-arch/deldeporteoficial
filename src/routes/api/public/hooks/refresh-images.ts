import { authorizedRssRequest } from "@/lib/rss-cycle-auth.server";
import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  findRealNewsImage,
  needsArticleImageRefresh,
  sanitizeArticleImageUrl,
  titleToImageQuery,
} from "@/lib/news-images.server";

async function recoverVideos() {
  const { recoverCorrespondentThumbnails } = await import("@/lib/correspondent-thumbnail.server");
  try {
    return await recoverCorrespondentThumbnails(supabaseAdmin);
  } catch {
    console.warn("[correspondents] Thumbnail recovery deferred.");
    return { error: "No se pudieron recuperar miniaturas" };
  }
}

async function refreshAll(onlyMissing: boolean) {
  const { data: rows, error } = await supabaseAdmin
    .from("articles")
    .select("id, title, category, image_url")
    .eq("is_original", false);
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
          .eq("is_original", false).eq("id", r.id);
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
      .eq("is_original", false).eq("id", r.id);
    if (!uerr) updated.push(r.id);
  }
  return { ok: true, updated: updated.length, failed: failed.length, total: rows?.length ?? 0 };
}

async function pruneChampionsAndUnsafeImages() {
  const { data: rows, error } = await supabaseAdmin
    .from("articles")
    .select("id, title, category, image_url")
    .eq("is_original", false);

  if (error) return { ok: false, error: error.message };

  let removedChampions = 0;
  let clearedUnsafe = 0;

  for (const row of rows ?? []) {
    if ((row.category as string) === "champions") {
      const { error: derr } = await supabaseAdmin.from("articles").delete().eq("is_original", false).eq("id", row.id);
      if (!derr) removedChampions += 1;
      continue;
    }

    if (row.image_url && needsArticleImageRefresh(row.image_url)) {
      const { error: uerr } = await supabaseAdmin
        .from("articles")
        .update({ image_url: null })
        .eq("is_original", false).eq("id", row.id);
      if (!uerr) clearedUnsafe += 1;
    }
  }

  return { ok: true, removedChampions, clearedUnsafe };
}

export const Route = createFileRoute("/api/public/hooks/refresh-images")({
  server: {
    handlers: {
      // El cron histórico solo completa imágenes ausentes. Nunca podar por POST.
      POST: async ({ request }) => {
        if (!(await authorizedRssRequest(request))) return new Response(null, { status: 401 });
        const params = new URL(request.url).searchParams;
        if (params.get("correspondents") === "1" && !params.has("prune"))
          return Response.json(await recoverVideos());
        if (params.get("missing") !== "1" || params.has("prune"))
          return new Response(null, { status: 400 });
        const correspondents = await recoverVideos();
        return Response.json({ ...(await refreshAll(true)), correspondents });
      },
      GET: async ({ request }) => {
        if (!(await authorizedRssRequest(request))) return new Response(null, { status: 401 });
        const url = new URL(request.url);
        const onlyMissing = url.searchParams.get("missing") === "1";
        const prune = url.searchParams.get("prune") === "1";

        if (prune) {
          const result = await pruneChampionsAndUnsafeImages();
          return Response.json(result);
        }

        const correspondents = onlyMissing ? await recoverVideos() : undefined;
        const result = await refreshAll(onlyMissing);
        return Response.json({ ...result, correspondents });
      },
    },
  },
});
