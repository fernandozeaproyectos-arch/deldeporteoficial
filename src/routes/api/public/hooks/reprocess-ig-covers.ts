import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { outpaintToHorizontal } from "@/lib/outpaint-cover.server";

async function run(limit: number) {
  const { data: rows, error } = await supabaseAdmin
    .from("articles")
    .select("id, image_url, source_url")
    .eq("source", "instagram")
    .not("image_url", "is", null)
    .order("published_at", { ascending: false })
    .limit(limit);
  if (error) return { ok: false, error: error.message };

  const processed: string[] = [];
  const skipped: string[] = [];

  for (const r of rows ?? []) {
    // Already processed (already stored in our ig-covers bucket)
    if ((r.image_url as string).includes("/storage/v1/object/public/ig-covers/")) {
      skipped.push(`${r.id}:already`);
      continue;
    }
    const key = `articles/${r.id}`;
    const result = await outpaintToHorizontal(r.image_url as string, key);
    if (!result.processed) {
      skipped.push(`${r.id}:${result.reason ?? "noop"}`);
      continue;
    }
    const { error: uerr } = await supabaseAdmin
      .from("articles")
      .update({ image_url: result.url, cover_fit: "cover" })
      .eq("id", r.id);
    if (uerr) {
      skipped.push(`${r.id}:db_${uerr.message}`);
      continue;
    }
    processed.push(r.id);
  }

  return { ok: true, processed: processed.length, skipped, scanned: rows?.length ?? 0 };
}

export const Route = createFileRoute("/api/public/hooks/reprocess-ig-covers")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const limit = Math.max(1, Math.min(50, Number(url.searchParams.get("limit") ?? "10")));
        try {
          const result = await run(limit);
          return Response.json(result);
        } catch (e: unknown) {
          const message = e instanceof Error ? e.message : "unknown";
          return Response.json({ ok: false, error: message }, { status: 500 });
        }
      },
    },
  },
});