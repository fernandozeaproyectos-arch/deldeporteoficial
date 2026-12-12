// ─────────────────────────────────────────────────────────────────────────────
// Reprocesado por lotes del histórico editorial.
//
// Para cada nota antigua:
//  1) saneado integral (entidades, embeds, créditos de foto, metadata del medio,
//     oraciones sin traducir, párrafos y frases repetidas);
//  2) redacción propia desde los HECHOS del propio material (composeFromFacts),
//     que reordena y reescribe la sintaxis y elimina clichés;
//  3) si la reescritura no valida, se conserva el texto saneado (nunca se
//     inventa nada ni se recorta información verificable).
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  dedupeSentences,
  dedupeSimilar,
  filterOnTopic,
  polishHeadline,
  sanitizeText,
  stripUntranslated,
} from "./content-quality";
import { composeFromFacts } from "./news-facts.server";
import { validateArticleShape } from "./non-ai-news-writer.server";

function htmlToParagraphs(html: string): string[] {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|h[1-6]|li)>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function sourceName(row: { source: string | null; source_url: string | null }): string | undefined {
  const url = row.source_url ?? "";
  const m = /^https?:\/\/([^/]+)/i.exec(url);
  if (m?.[1]) return m[1].replace(/^www\./, "");
  const s = row.source ?? "";
  const dm = /([a-z0-9-]+\.[a-z]{2,})/i.exec(s);
  return dm?.[1];
}

export interface ReprocessRow {
  id: string;
  title: string;
  excerpt: string | null;
  content: string | null;
  source: string | null;
  source_url: string | null;
}

export interface ReprocessResult {
  title: string;
  excerpt: string;
  content: string;
  mode: "rewritten" | "cleaned";
}

/** Reprocesa una nota en memoria. Devuelve null si no hay nada que cambiar. */
export function reprocessArticle(row: ReprocessRow): ReprocessResult | null {
  const title = sanitizeText(row.title ?? "");
  if (!title) return null;

  const excerptClean = stripUntranslated(dedupeSentences(sanitizeText(row.excerpt ?? "")));

  const rawParas = htmlToParagraphs(row.content ?? "")
    .map((p) => stripUntranslated(dedupeSentences(sanitizeText(p))))
    .filter((p) => p.length > 0);

  const onTopic = filterOnTopic(title, excerptClean, rawParas);
  const cleaned = dedupeSimilar(onTopic, 0.72).filter((p) => p.length >= 40);
  if (cleaned.length === 0) return null;

  const cleanedContent = cleaned.join("\n\n");
  const cleanedChars = cleanedContent.length;

  // Redacción propia desde los hechos del material ya saneado.
  const composed = composeFromFacts({
    title,
    description: excerptClean,
    paragraphs: cleaned,
    sourceName: sourceName(row),
  });

  if (composed) {
    const content = composed.paragraphs.join("\n\n");
    const keepsEnoughInfo = content.length >= Math.floor(cleanedChars * 0.55);
    const check = validateArticleShape(content, `${composed.headline} ${excerptClean}`);
    if (keepsEnoughInfo && check.ok) {
      return {
        title: polishHeadline(composed.headline, 150) || polishHeadline(title, 150) || title,
        excerpt: (composed.excerpt || excerptClean).slice(0, 280),
        content,
        mode: "rewritten",
      };
    }
  }

  const changed =
    cleanedContent !== (row.content ?? "").trim() ||
    excerptClean !== (row.excerpt ?? "").trim() ||
    title !== (row.title ?? "").trim();
  if (!changed) return null;

  return {
    title: polishHeadline(title, 150) || title,
    excerpt: (excerptClean || cleaned[0]!).slice(0, 280),
    content: cleanedContent,
    mode: "cleaned",
  };
}

export interface BatchOptions {
  limit: number;
  includeArchived?: boolean;
}

export async function reprocessBatch(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: SupabaseClient<any, any, any>,
  { limit, includeArchived = false }: BatchOptions,
) {
  let query = db
    .from("articles")
    .select("id, title, excerpt, content, source, source_url, status")
    .eq("is_original", false)
    .is("rewritten_at", null)
    .order("published_at", { ascending: false })
    .limit(limit);
  if (!includeArchived) query = query.in("status", ["published", "review"]);

  const { data, error } = await query;
  if (error) return { ok: false, error: error.message };

  const rows = (data ?? []) as unknown as ReprocessRow[];
  let rewritten = 0;
  let cleanedCount = 0;
  let untouched = 0;
  const failed: string[] = [];

  for (const row of rows) {
    const stamp = new Date().toISOString();
    let result: ReprocessResult | null = null;
    try {
      result = reprocessArticle(row);
    } catch {
      result = null;
    }

    const payload = result
      ? { title: result.title, excerpt: result.excerpt, content: result.content, rewritten_at: stamp }
      : { rewritten_at: stamp };

    const { error: uerr } = await db.from("articles").update(payload).eq("is_original", false).eq("id", row.id);
    if (uerr) {
      failed.push(`${row.id}:${uerr.message}`);
      continue;
    }
    if (!result) untouched += 1;
    else if (result.mode === "rewritten") rewritten += 1;
    else cleanedCount += 1;
  }

  const { count } = await db
    .from("articles")
    .select("id", { count: "exact", head: true })
    .eq("is_original", false)
    .is("rewritten_at", null)
    .in("status", includeArchived ? ["published", "review", "archived"] : ["published", "review"]);

  return {
    ok: true,
    scanned: rows.length,
    rewritten,
    cleaned: cleanedCount,
    untouched,
    failed,
    remaining: count ?? 0,
  };
}
