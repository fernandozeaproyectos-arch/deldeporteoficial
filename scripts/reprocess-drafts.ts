/**
 * Reprocesamiento local de borradores ya pagados (sin nuevas llamadas de IA).
 * Uso: bun scripts/reprocess-drafts.ts [--apply]
 */
import { createClient } from "@supabase/supabase-js";
import { normalizeGeneratedDraft, draftShapeReason } from "@/lib/draft-normalizer";
import { reviewPublication } from "@/lib/content-quality";

const apply = process.argv.includes("--apply");
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

const { data, error } = await db
  .from("articles")
  .select("id, slug, title, excerpt, content, category, source, source_url, status, created_at")
  .eq("status", "review")
  .gte("created_at", "2026-09-23T00:00:00Z")
  .order("created_at");

if (error) throw error;

for (const row of data ?? []) {
  if (!row.content || !row.title) {
    console.log(`[missing_stored_draft] ${row.slug}`);
    continue;
  }
  const n = normalizeGeneratedDraft({ title: row.title, excerpt: row.excerpt ?? "", content: row.content });
  const reasons: string[] = [];
  if (!n.ok) reasons.push(n.reason ?? "entradilla irreparable");
  const review = reviewPublication({
    title: n.title,
    excerpt: n.excerpt,
    content: n.content,
    source: row.source ?? "",
    sourceUrl: row.source_url ?? "",
    category: row.category ?? undefined,
    automatic: true,
    articleType: "noticia",
  });
  reasons.push(...review.reasons);
  const shape = draftShapeReason(normalizeGeneratedDraft(review.clean));
  if (shape) reasons.push(shape);

  if (reasons.length === 0) {
    console.log(`[publicable] ${row.slug} | formato ${n.format} | entradilla ${n.excerpt.length} (${n.excerptMethod})`);
    if (apply) {
      const upd = await db
        .from("articles")
        .update({
          title: review.clean.title,
          excerpt: review.clean.excerpt,
          content: review.clean.content,
          status: "published",
          published_at: new Date().toISOString(),
        })
        .eq("id", row.id);
      console.log(upd.error ? `  ERROR: ${upd.error.message}` : `  publicada: /noticia/${row.slug}`);
    }
  } else {
    console.log(`[en revisión] ${row.slug}\n    - ${reasons.join("\n    - ")}`);
  }
}
