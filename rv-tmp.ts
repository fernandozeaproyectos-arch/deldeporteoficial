import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { normalizeGeneratedDraft, draftShapeReason } from "@/lib/draft-normalizer";
import { validateAiDraft } from "@/lib/news-source";
import { reviewPublication } from "@/lib/content-quality";
import { checkTemporal } from "@/lib/news-temporal.server";
import { excludedTopicReason, unsupportedCategoryReason } from "@/lib/editorial-context";
import { extraVerificationReason } from "@/lib/news-verification.server";
import { resolveCover } from "@/lib/cover-image.server";
const APPLY = process.argv.includes("--apply");
const slugs = process.argv.filter(a=>a.startsWith("s:")).map(a=>a.slice(2));
const OFFICIAL = /(realmadrid\.com|fcbarcelona\.com|clubamerica|chivasdecorazon|ligamx\.net|laliga\.com|uefa\.com|fifa\.com)/;
for (const like of slugs) {
  const { data: a } = await supabaseAdmin.from("articles").select("*").like("slug", `${like}%`).maybeSingle();
  if (!a) { console.log("NO", like); continue; }
  const reasons: string[] = [];
  const n = normalizeGeneratedDraft({ title: a.title, excerpt: a.excerpt ?? "", content: a.content });
  if (!n.ok) reasons.push(n.reason ?? "entradilla");
  const text = `${n.title} ${n.excerpt} ${n.content}`;
  const ex = excludedTopicReason(text); if (ex) reasons.push(ex);
  const un = unsupportedCategoryReason(text); if (un) reasons.push(un);
  reasons.push(...validateAiDraft(n, { declaredCategory: a.category }));
  const rv = reviewPublication({ ...n, source: a.source, sourceUrl: a.source_url, category: a.category, automatic: true, articleType: a.article_type });
  reasons.push(...rv.reasons);
  const sh = draftShapeReason(normalizeGeneratedDraft(rv.clean)); if (sh) reasons.push(sh);
  const t = await checkTemporal({ title: rv.clean.title, description: rv.clean.excerpt, body: rv.clean.content });
  reasons.push(...t.reasons);
  const src = String(a.source ?? "");
  const list = (src.split(/verificado:|fuente unica:/)[1] ?? "").split("·")[0]!.split(",").map(s=>s.trim()).filter(Boolean);
  const extra = extraVerificationReason({ text, official: OFFICIAL.test(a.source_url ?? ""), trusted: true,
    verification: { status: /verificado/.test(src) ? "verified" : "single-source", sources: list.length ? list : [a.source_url ?? ""], unconfirmed: false, resultStage: null } });
  if (extra) reasons.push(extra);
  console.log(`\n${a.slug}\n  status=${a.status} excerpt(${n.excerpt.length})=${n.excerpt}\n  reasons=${JSON.stringify(reasons)}`);
  if (APPLY && reasons.length === 0) {
    const cover = await resolveCover({ pageUrl: a.source_url, category: a.category, credit: a.image_credit && a.image_credit !== "DelDeporte" ? a.image_credit : (src.split("·")[0]!.trim() || "Fuente") });
    const { error } = await supabaseAdmin.from("articles").update({
      status: "published", published_at: new Date().toISOString(), review_reason: null,
      title: rv.clean.title || n.title, excerpt: rv.clean.excerpt || n.excerpt, content: rv.clean.content || n.content,
      image_url: cover.image_url, image_source_url: cover.image_source_url, image_original_url: cover.image_original_url,
      image_credit: cover.image_credit, image_caption: cover.image_status === "stored" ? `${a.title}. Imagen difundida por ${cover.image_credit}.` : cover.image_caption,
      image_status: cover.image_status, image_rejection_reason: cover.image_rejection_reason, image_checked_at: cover.image_checked_at,
    } as never).eq("id", a.id);
    console.log("  PUBLISHED", error?.message ?? "ok", cover.image_status, cover.image_url);
  }
}
