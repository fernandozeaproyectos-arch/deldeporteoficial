import { publicationLanguageReason } from "./content-quality";
import type { supabaseAdmin } from "@/integrations/supabase/client.server";
import { type CoverRegistry } from "./cover-registry.server";
import { exclusiveCoverProblem } from "./cover-image.server";
import { articleDetailProblems } from "./article-details";
import { rssBlockingReasons } from "./rss-publication";
export const LEGACY_COVER_REVIEW_REASON =
  "Portada pendiente de verificación; la noticia se conserva para reparación automática.";

/** Undo only the previous automatic cache-only deferral. Other editorial reviews
 * remain untouched. Verify the actual photo before restoring its old visibility. */
export async function restoreCoverDeferredArticles(
  client: typeof supabaseAdmin,
  registry: CoverRegistry,
  assertLease: () => Promise<void>,
  verify: typeof exclusiveCoverProblem = (url, library, id) =>
    exclusiveCoverProblem(url, library, id, true),
  now = Date.now,
) {
  const { data: rows, error } = await client
    .from("articles")
    .select(
      "id,title,excerpt,content,image_url,review_reason,image_rejection_reason,updated_at,scheduled_at",
    )
    .eq("status", "review").eq("is_original", false)
    .eq("image_rejection_reason", LEGACY_COVER_REVIEW_REASON);
  if (error) throw new Error("No se pudo consultar la recuperación de publicaciones.");
  const started = now();
  let restored = 0;
  for (const row of rows ?? []) {
    if (now() - started >= 8000) break;
    if (row.image_rejection_reason !== LEGACY_COVER_REVIEW_REASON) continue;
    if (publicationLanguageReason(row.title, row.excerpt ?? "", row.content)) continue;
    const remaining = (row.review_reason ?? "")
      .replace(/Portada pendiente de verificaci[oó]n[\s\S]*$/i, "")
      .trim();
    const reasons = remaining ? remaining.split(/(?<=[.])\s+/) : [];
    if (rssBlockingReasons(reasons).length || articleDetailProblems(row.title, row.content).length)
      continue;
    if (await verify(row.image_url, registry, row.id)) continue;
    await assertLease();
    const patch = {
      status: row.scheduled_at ? ("scheduled" as const) : ("published" as const),
      image_status: "stored",
      image_rejection_reason: null,
      review_reason: remaining || null,
      image_checked_at: new Date(now()).toISOString(),
      updated_at: new Date(now()).toISOString(),
    };
    let update = client
      .from("articles")
      .update(patch)
      .eq("id", row.id)
      .eq("status", "review").eq("is_original", false)
      .eq("image_rejection_reason", LEGACY_COVER_REVIEW_REASON);
    update = row.updated_at
      ? update.eq("updated_at", row.updated_at)
      : update.is("updated_at", null);
    const { data: saved, error: saveError } = await update.select("id").maybeSingle();
    if (saveError) throw new Error("No se pudo recuperar la visibilidad de la noticia.");
    if (!saved) continue;
    const claim = registry.claims.find((claim) => claim.id === row.id);
    if (claim) registry.remember({ ...claim, ...patch });
    restored++;
  }
  return restored;
}
