// ─────────────────────────────────────────────────────────────────────────────
// RECUPERACIÓN EDITORIAL ÚNICA — 14 al 20 de septiembre de 2026.
//
// Revisa EXCLUSIVAMENTE los candidatos ya captados en ese periodo (notas en
// revisión con fuente guardada). No capta nada nuevo de Internet, no consulta
// la API deportiva y no toca el cron normal.
//
// Reglas: máximo una nota por día (siete en total), selección y puntuación
// deterministas (sin IA), lotes de hasta tres candidatos y un máximo de tres
// llamadas de IA, reservadas de forma atómica dentro del tope diario de ocho.
// Las notas recuperadas se publican con la fecha real de hoy y se marcan como
// archivo (`is_archive_recovery`), conservando la fecha de los hechos.
// ─────────────────────────────────────────────────────────────────────────────
import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { isSearchEngineHost } from "@/lib/news-images.server";
import { rewriteBatch, failedFlags, type BatchCandidate } from "@/lib/ai-news-writer.server";
import { editorialScore, isClasicoTopic } from "@/lib/news-priority";
import { validateArticleShape } from "@/lib/non-ai-news-writer.server";
import {
  cleanEditorialField,
  reviewArticleQuality,
  issuesToText,
  reviewPublication,
  EXCLUDED_TOPIC,
  normalizedTitleKey,
  isValidSourceUrl,
  looksEnglish,
  detectSportCategory,
  endsAbruptly,
  isBrokenExcerpt,
  hasIncompleteTemporalFragment,
} from "@/lib/content-quality";

/** Periodo recuperable (hora de Ciudad de México, UTC-6). */
const PERIOD_START = "2026-09-14T06:00:00.000Z";
const PERIOD_END = "2026-09-21T06:00:00.000Z";
const MAX_NOTES = 7;
const BATCH_SIZE = 3;
const MAX_AI_CALLS = 3;
const DAILY_AI_LIMIT = 8;

const CLICHE_RX =
  /\b(al filo de (?:sus|los) asientos|duelo electrizante|choque vibrante|gran espect[aá]culo|lleno de emociones|emociones a flor de piel)\b/i;
/** Expresiones que harían parecer vigente una nota de archivo. */
const PRESENT_TENSE_RX = /\b(hoy|ayer|mañana|anoche|esta noche|esta tarde|última hora|ultima hora|ahora mismo)\b/i;

function mxDay(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date(iso));
}

function prettyHost(link: string, fallback?: string | null): string {
  try {
    const host = new URL(link).hostname.replace(/^www\./, "");
    const base = host.split(".")[0] ?? host;
    return base.length <= 4 ? base.toUpperCase() : base.charAt(0).toUpperCase() + base.slice(1);
  } catch {
    return String(fallback ?? "").trim();
  }
}

function paragraphsOf(content: string): string[] {
  return String(content ?? "")
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

async function reserveAiCall(logId: string): Promise<boolean> {
  const { data, error } = await (supabaseAdmin as any).rpc("reserve_news_ai_call", {
    p_log_id: logId,
    p_limit: DAILY_AI_LIMIT,
  });
  if (error) {
    console.error("[recover-archive] no se pudo reservar la llamada de IA", error);
    return false;
  }
  return data === true;
}

interface Candidate {
  row: any;
  day: string;
  score: number;
  subject: string | null;
  paragraphs: string[];
}

async function runRecovery() {
  const perDay: Record<string, { candidates: number; chosen?: string; reason?: string }> = {};
  for (let d = 14; d <= 20; d += 1) perDay[`2026-09-${d}`] = { candidates: 0, reason: "sin candidatos con fuente verificable" };

  const { data: rows } = await supabaseAdmin
    .from("articles")
    .select(
      "id, slug, title, excerpt, content, category, image_url, image_credit, source, source_url, created_at, published_at",
    )
    .eq("status", "review" as never)
    .eq("is_archive_recovery", false as never)
    .gte("created_at", PERIOD_START)
    .lt("created_at", PERIOD_END)
    .limit(1000);

  // Duplicados: URL y títulos ya publicados.
  const { data: pub } = await supabaseAdmin
    .from("articles")
    .select("title, source_url")
    .eq("status", "published" as never)
    .limit(2000);
  const publishedUrls = new Set((pub ?? []).map((r: any) => String(r.source_url ?? "")).filter(Boolean));
  const publishedTitles = new Set((pub ?? []).map((r: any) => normalizedTitleKey(String(r.title ?? ""))));

  const rejected: string[] = [];
  const seenUrl = new Set<string>();
  const seenTitle = new Set<string>();
  const candidates: Candidate[] = [];

  for (const r of (rows ?? []) as any[]) {
    const day = mxDay(String(r.created_at));
    const key = day.replace(/^2026-09-0?/, "2026-09-");
    const bucket = perDay[key] ?? perDay[day];
    const url = String(r.source_url ?? "");
    const head = `${r.title ?? ""} ${r.excerpt ?? ""}`;

    if (!isValidSourceUrl(url) || isSearchEngineHost(url)) continue;
    if (EXCLUDED_TOPIC.test(head)) continue;
    if (looksEnglish(String(r.title ?? ""))) continue;
    if (!r.image_url) continue;
    if (publishedUrls.has(url) || publishedTitles.has(normalizedTitleKey(String(r.title ?? "")))) continue;
    if (seenUrl.has(url)) continue;
    const tkey = normalizedTitleKey(String(r.title ?? ""));
    if (seenTitle.has(tkey)) continue;
    const paragraphs = paragraphsOf(r.content);
    if (paragraphs.length < 3) continue;
    // Material aprovechable: titular completo, entradilla sana y tema
    // coherente con su categoría. Sin esto no hay ángulo editorial útil.
    const title = String(r.title ?? "");
    if (title.length < 40 || endsAbruptly(title) || hasIncompleteTemporalFragment(title)) continue;
    if (isBrokenExcerpt(String(r.excerpt ?? ""))) continue;
    const detected = detectSportCategory(`${title} ${paragraphs.join(" ").slice(0, 1500)}`);
    if (detected && detected !== String(r.category)) continue;

    seenUrl.add(url);
    seenTitle.add(tkey);
    if (bucket) bucket.candidates += 1;

    const ed = editorialScore({ title: String(r.title ?? ""), description: String(r.excerpt ?? ""), link: url });
    const clasico = isClasicoTopic(`${head} ${paragraphs.join(" ").slice(0, 1200)}`) ? 60 : 0;
    candidates.push({
      row: r,
      day: key,
      score: ed.score + clasico,
      subject: clasico ? "Clásico Nacional" : ed.subject,
      paragraphs,
    });
  }

  // Mejor candidato de cada día (máximo siete).
  const chosen: Candidate[] = [];
  for (const day of Object.keys(perDay)) {
    const best = candidates
      .filter((c) => c.day === day)
      .sort((a, b) => b.score - a.score)[0];
    const bucket = perDay[day]!;
    if (!best) {
      bucket.reason = bucket.candidates > 0 ? "sin material suficiente" : "sin candidatos con fuente verificable";
      continue;
    }
    bucket.chosen = best.row.title;
    bucket.reason = undefined;
    chosen.push(best);
    if (chosen.length >= MAX_NOTES) break;
  }

  // Bitácora de la operación (reutiliza la tabla existente).
  const { data: logRow } = await supabaseAdmin
    .from("news_run_log")
    .insert({ started_at: new Date().toISOString(), detail: "recuperación de archivo 14–20 sep" } as never)
    .select("id")
    .maybeSingle();
  const logId = (logRow as any)?.id as string | undefined;

  const published: string[] = [];
  const review: Array<{ slug: string; reason: string }> = [];
  let aiCalls = 0;

  for (let i = 0; i < chosen.length && aiCalls < MAX_AI_CALLS; i += BATCH_SIZE) {
    const slice = chosen.slice(i, i + BATCH_SIZE);
    const ctx = new Map<string, Candidate>();
    const batch: BatchCandidate[] = slice.map((c, n) => {
      const id = `a${i + n + 1}`;
      ctx.set(id, c);
      return {
        id,
        title: String(c.row.title ?? ""),
        description: String(c.row.excerpt ?? ""),
        sourceName: prettyHost(String(c.row.source_url), c.row.source),
        paragraphs: c.paragraphs.slice(0, 8),
        kind: "resumen",
        eventState: "finalizado",
        eventAt: c.row.created_at,
      };
    });

    if (!logId || !(await reserveAiCall(logId))) {
      rejected.push("tope diario de llamadas de IA alcanzado");
      break;
    }
    aiCalls += 1;

    const rewritten = await rewriteBatch(batch);
    for (const draft of rewritten) {
      const c = ctx.get(draft.id);
      if (!c) continue;
      const row = c.row;
      const reasons: string[] = [];

      const quality = reviewArticleQuality({
        title: draft.title,
        excerpt: draft.excerpt,
        content: draft.content,
      });
      if (!quality.ok) reasons.push(issuesToText(quality.issues));
      const clean = quality.clean;

      const rev = reviewPublication({
        ...clean,
        source: row.source,
        sourceUrl: row.source_url,
        sourceText: c.paragraphs.join("\n\n"),
        category: row.category,
        automatic: true,
        articleType: "noticia",
      });
      reasons.push(...rev.reasons);

      const title = rev.clean.title || cleanEditorialField(clean.title);
      const excerpt = cleanEditorialField(rev.clean.excerpt);
      if (title.length < 60 || title.length > 110) reasons.push("El titular no mide entre 60 y 110 caracteres.");
      if (excerpt.length < 120 || excerpt.length > 220) reasons.push("La entradilla no mide entre 120 y 220 caracteres.");
      const body = rev.clean.content;
      if (paragraphsOf(body).length < 4) reasons.push("El cuerpo tiene menos de cuatro párrafos.");
      const shape = validateArticleShape(body);
      if (!shape.ok) reasons.push(`Forma del artículo: ${shape.reason}`);
      const failed = failedFlags(draft.assessment);
      if (failed.length > 0) reasons.push(`autoevaluación negativa: ${failed.join(", ")}`);
      const all = `${title} ${excerpt} ${body}`;
      if (CLICHE_RX.test(all)) reasons.push("frases genéricas de relleno");
      if (PRESENT_TENSE_RX.test(all)) reasons.push("usa expresiones de actualidad en una nota de archivo");
      const credit = row.image_credit || prettyHost(String(row.source_url), row.source);
      if (!row.image_url || !credit) reasons.push("imagen sin crédito verificable");

      const canPublish = reasons.length === 0;
      const nowIso = new Date().toISOString();
      const eventDay = c.day;

      const { error } = await supabaseAdmin
        .from("articles")
        .update({
          title,
          excerpt,
          content: body,
          article_type: "noticia" as never,
          author: "Redacción DelDeporte",
          status: (canPublish ? "published" : "review") as never,
          review_reason: canPublish ? null : reasons.join(" ").slice(0, 600),
          image_credit: credit,
          image_caption: `${title}. Imagen difundida por ${credit}.`.slice(0, 300),
          is_archive_recovery: true,
          archive_event_date: eventDay,
          source_published_at: row.created_at,
          featured: false,
          needs_source_review: false,
          // Fecha real de publicación: nunca se falsea con la del periodo.
          published_at: canPublish ? nowIso : row.published_at,
          content_modified_at: nowIso,
          updated_at: nowIso,
        } as never)
        .eq("id", row.id);

      if (error) {
        review.push({ slug: String(row.slug), reason: error.message });
        continue;
      }
      if (canPublish) published.push(String(row.slug));
      else review.push({ slug: String(row.slug), reason: reasons.join(" ").slice(0, 300) });
    }
  }

  if (logId) {
    await supabaseAdmin
      .from("news_run_log")
      .update({
        finished_at: new Date().toISOString(),
        candidates: candidates.length,
        published: published.length,
        pending: review.length,
        sent_to_ai: chosen.length,
        ai_calls: aiCalls,
        outcome: published.length > 0 ? "publicado" : "sin publicaciones",
        detail: "recuperación de archivo 14–20 sep",
      } as never)
      .eq("id", logId);
  }

  return {
    ok: true,
    period: "2026-09-14 → 2026-09-20",
    perDay,
    selected: chosen.map((c) => ({ day: c.day, score: c.score, subject: c.subject, title: c.row.title })),
    published,
    review,
    aiCalls,
    aiRemainingHint: `${aiCalls} de ${MAX_AI_CALLS} permitidas en la recuperación (tope diario ${DAILY_AI_LIMIT})`,
    notes: rejected,
  };
}

export const Route = createFileRoute("/api/public/hooks/recover-archive")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        if (url.searchParams.get("run") !== "1") {
          return Response.json({ ok: false, error: "usa ?run=1 para ejecutar la recuperación única" }, { status: 400 });
        }
        try {
          return Response.json(await runRecovery());
        } catch (e) {
          return Response.json({ ok: false, error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
        }
      },
    },
  },
});
