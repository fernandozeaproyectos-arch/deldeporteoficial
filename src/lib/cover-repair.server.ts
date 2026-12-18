import type { supabaseAdmin } from "@/integrations/supabase/client.server";
import { type CoverRegistry } from "./cover-registry.server";
import { resolveCover } from "./cover-image.server";

/** Fix existing published repeats too. If a distinct photo cannot be verified,
 * move only that story to review as explicitly requested by the owner. */
export async function repairPublishedCovers(
  client: typeof supabaseAdmin,
  registry: CoverRegistry,
  assertLease: () => Promise<void>,
) {
  const signal = AbortSignal.timeout(12_000);
  let repaired = 0;
  for (const claim of registry.repairTargets()) {
    if (signal.aborted) break;
    await assertLease();
    let credit = "Fuente original";
    try {
      if (claim.source_url) credit = new URL(claim.source_url).hostname.replace(/^www\./, "");
    } catch {
      /* malformed old source remains in review */
    }
    const cover = claim.source_url
      ? await resolveCover({
          pageUrl: claim.source_url,
          category: claim.category,
          credit,
          articleId: claim.id,
          registry,
          signal,
          client,
          imageUrls: [claim.image_original_url ?? claim.image_url ?? ""],
        })
      : null;
    await assertLease();
    const stored = cover?.image_status === "stored";
    const warning = `Portada exclusiva: ${cover?.image_rejection_reason ?? "falta una fotografía distinta verificable"}`;
    const patch = stored
      ? {
          image_url: cover.image_url,
          image_original_url: cover.image_original_url,
          image_source_url: cover.image_source_url,
          image_status: cover.image_status,
          image_rejection_reason: null,
          image_checked_at: cover.image_checked_at,
          image_credit: cover.image_credit,
          image_caption: cover.image_caption,
          updated_at: new Date().toISOString(),
        }
      : {
          status: "review" as const,
          image_status: "missing",
          image_rejection_reason: warning,
          review_reason: [claim.review_reason, warning].filter(Boolean).join(" ").slice(0, 600),
          updated_at: new Date().toISOString(),
        };
    let update = client.from("articles").update(patch).eq("id", claim.id).eq("is_original", false).eq("status", "published");
    update = claim.updated_at
      ? update.eq("updated_at", claim.updated_at)
      : update.is("updated_at", null);
    const { data, error } = await update.select("id").maybeSingle();
    if (error) throw new Error("No se pudo guardar la corrección de la portada.");
    if (!data) continue;
    await client.from("app_secrets").delete().eq("key",`cover-repair:${claim.id}`);
    registry.remember({
      ...claim,
      ...patch,
      needsRepair:false,
      fingerprint: stored ? cover.fingerprint : claim.fingerprint,
    });
    repaired++;
  }
  return repaired;
}
