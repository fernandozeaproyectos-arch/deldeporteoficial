import { ownCoverPath } from "./cover-delivery";
import { verifiablePhoto } from "./cover-photo.server";
import type { supabaseAdmin } from "@/integrations/supabase/client.server";
import { isFallbackCover } from "./cover-fallback";
import { coverAssetKey } from "./cover-uniqueness";
import {
  coverFingerprint,
  fingerprintFromUrl,
  visuallyRepeated,
  type CoverFingerprint,
} from "./cover-fingerprint.server";
import { imageHash } from "./cover-image";

type Client = typeof supabaseAdmin;
export interface CoverClaim {
  id: string;
  image_url: string | null;
  image_original_url: string | null;
  image_source_url: string | null;
  source_url: string | null;
  category: string;
  title: string;
  status: string;
  created_at: string;
  updated_at?: string | null;
  review_reason?: string | null;
  fingerprint?: CoverFingerprint;
  needsRepair?: boolean;
}
export class CoverRegistry {
  constructor(public claims: CoverClaim[]) {}
  reason(url: string, fingerprint: CoverFingerprint, articleId?: string): string | null {
    const key = coverAssetKey(url);
    for (const claim of this.claims) {
      if (claim.id === articleId || !claim.image_url || isFallbackCover(claim.image_url)) continue;
      const aliases = [claim.image_url, claim.image_original_url, claim.image_source_url];
      if (key && aliases.some((alias) => coverAssetKey(alias) === key))
        return "La fotografía ya pertenece a otra noticia.";
      const legacyHash = decodeURIComponent(claim.image_url).match(
        /-([a-f0-9]{16})\.(?:jpe?g|png|webp)/,
      )?.[1];
      if (legacyHash && fingerprint.sha256.startsWith(legacyHash))
        return "La fotografía ya pertenece a otra noticia (archivo idéntico).";
      if (claim.fingerprint && visuallyRepeated(fingerprint, claim.fingerprint))
        return "La fotografía es visualmente igual o demasiado parecida a la de otra noticia.";
    }
    if (
      this.claims.some(
        (c) =>
          c.id !== articleId &&
          c.image_url &&
          ["published", "scheduled"].includes(c.status) &&
          !isFallbackCover(c.image_url) &&
          !c.fingerprint,
      )
    ) {
      return "No se ha podido completar la comparación visual con las portadas anteriores.";
    }
    return null;
  }
  remember(claim: CoverClaim) {
    this.claims = this.claims.filter((c) => c.id !== claim.id);
    this.claims.push(claim);
  }
  repairTargets() {
    const seen: CoverClaim[] = [];
    const targets: CoverClaim[] = [];
    for (const claim of [...this.claims].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
      const missing = !claim.image_url || isFallbackCover(claim.image_url);
      const duplicate = seen.some((previous) => {
        const aliases = [claim.image_url, claim.image_original_url, claim.image_source_url]
          .map(coverAssetKey)
          .filter(Boolean);
        return (
          [previous.image_url, previous.image_original_url, previous.image_source_url].some(
            (url) => {
              const key = coverAssetKey(url);
              return key && aliases.includes(key);
            },
          ) ||
          (claim.fingerprint &&
            previous.fingerprint &&
            visuallyRepeated(claim.fingerprint, previous.fingerprint))
        );
      });
      if (
        claim.status === "published" &&
        (missing || duplicate || !claim.fingerprint || claim.needsRepair)
      )
        targets.push(claim);
      if (!missing) seen.push(claim);
    }
    return targets;
  }
}
/** Existing table/cache only: no schema changes or image providers. */
export async function loadCoverRegistry(client: Client): Promise<CoverRegistry> {
  const claims: CoverClaim[] = [];
  let after: string | null = null;
  while (true) {
    let query = client
      .from("articles")
      .select(
        "id,image_url,image_original_url,image_source_url,source_url,category,title,status,created_at,updated_at,review_reason",
      )
      .order("id", { ascending: true })
      .limit(500);
    if (after) query = query.gt("id", after);
    const { data, error } = await query;
    if (error) throw new Error("No se pudo verificar la exclusividad de las portadas.");
    if (!data?.length) break;
    claims.push(...data);
    after = data.at(-1)!.id;
    if (data.length < 500) break;
  }
  let lastRepairKey: string | null = null;
  const repairIds = new Set<string>();
  while (true) {
    let query = client
      .from("app_secrets")
      .select("key")
      .like("key", "cover-repair:%")
      .order("key")
      .limit(500);
    if (lastRepairKey) query = query.gt("key", lastRepairKey);
    const { data, error } = await query;
    if (error || !data?.length) break;
    for (const row of data) repairIds.add(row.key.slice("cover-repair:".length));
    lastRepairKey = data.at(-1)!.key;
    if (data.length < 500) break;
  }
  for (const claim of claims) claim.needsRepair = repairIds.has(claim.id);
  // Read the cache in pages, not one HTTP request per historical photograph.
  const cached = new Map<string, string>();
  let lastCacheKey: string | null = null;
  while (true) {
    let query = client
      .from("app_secrets")
      .select("key,value")
      .like("key", "cover-fingerprint:%")
      .order("key")
      .limit(500);
    if (lastCacheKey) query = query.gt("key", lastCacheKey);
    const { data, error } = await query;
    if (error) throw new Error("No se pudo leer la caché de portadas.");
    if (!data?.length) break;
    for (const row of data) cached.set(row.key, row.value);
    lastCacheKey = data.at(-1)!.key;
    if (data.length < 500) break;
  }
  for (const claim of claims) {
    if (!claim.image_url || isFallbackCover(claim.image_url)) continue;
    claim.fingerprint = fingerprintFromUrl(claim.image_url) ?? undefined;
    if (claim.fingerprint) continue;
    const value = cached.get(
      `cover-fingerprint:${await imageHash(new TextEncoder().encode(claim.image_url))}`,
    );
    if (!value) continue;
    try {
      const parsed = JSON.parse(value) as CoverFingerprint;
      if (
        /^[a-f0-9]{64}$/.test(parsed.sha256) &&
        parsed.visual?.length &&
        parsed.visual.every((hash) => /^[a-f0-9]{16}$/.test(hash))
      )
        claim.fingerprint = parsed;
    } catch {
      /* bad cache entries are repaired later, never trusted */
    }
  }
  return new CoverRegistry(claims);
}

/** A legacy photo that cannot be compared is removed from public circulation,
 * rather than blocking every new story. Keep its data for automatic repair. */
export async function deferUnverifiedCovers(
  client: Client,
  registry: CoverRegistry,
  assertLease: () => Promise<void>,
) {
  const unknown = registry.claims.filter(
    (claim) =>
      ["published", "scheduled"].includes(claim.status) &&
      claim.image_url &&
      !isFallbackCover(claim.image_url) &&
      !claim.fingerprint,
  );
  let deferred = 0;
  for (let start = 0; start < unknown.length; start += 8) {
    const results = await Promise.allSettled(
      unknown.slice(start, start + 8).map(async (claim) => {
        await assertLease();
        const reason =
          "Portada pendiente de verificación; la noticia se conserva para reparación automática.";
        const patch = {
          status: "review" as const,
          image_status: "missing",
          image_rejection_reason: reason,
          review_reason: [claim.review_reason, reason].filter(Boolean).join(" ").slice(0, 600),
          updated_at: new Date().toISOString(),
        };
        let update = client
          .from("articles")
          .update(patch)
          .eq("id", claim.id)
          .eq("status", claim.status as "published" | "scheduled");
        update = claim.updated_at
          ? update.eq("updated_at", claim.updated_at)
          : update.is("updated_at", null);
        const { data, error } = await update.select("id").maybeSingle();
        if (error) throw new Error("No se pudo aplazar la portada anterior sin verificar.");
        if (!data) return;
        registry.remember({ ...claim, ...patch });
        deferred++;
      }),
    );
    const failure = results.find((result) => result.status === "rejected");
    if (failure?.status === "rejected") throw failure.reason;
  }
  return deferred;
}

/** Optional maintenance runs after publication, with a shared short deadline. */
export async function hydrateCoverFingerprints(
  client: Client,
  registry: CoverRegistry,
  assertLease: () => Promise<void>,
  signal: AbortSignal = AbortSignal.timeout(8000),
  doFetch: typeof fetch = fetch,
) {
  const pending = registry.claims.filter(
    (claim) => claim.image_url && !isFallbackCover(claim.image_url) && !claim.fingerprint,
  );
  let cursor = 0,
    hydrated = 0;
  await Promise.all(
    Array.from({ length: 1 }, async () => {
      while (cursor < pending.length && !signal.aborted) {
        const claim = pending[cursor++]!;
        try {
          const url = claim.image_url!;
          let bytes: Uint8Array,
            contentType: string | null = null;
          const path = ownCoverPath(url);
          if (path) {
            const { data, error } = await client.storage.from("article-images").download(path);
            if (error || !data) continue;
            bytes = new Uint8Array(await data.arrayBuffer());
            contentType = data.type;
          } else {
            const response = await doFetch(url, {
              headers: { accept: "image/jpeg,image/png;q=0.9" },
              signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]),
            });
            if (!response.ok) continue;
            bytes = new Uint8Array(await response.arrayBuffer());
            contentType = response.headers.get("content-type");
          }
          const fingerprint = await coverFingerprint(
            await verifiablePhoto(url, bytes, contentType, doFetch, signal),
          );
          if (signal.aborted) continue;
          await assertLease();
          const key = `cover-fingerprint:${await imageHash(new TextEncoder().encode(url))}`;
          const { error } = await client
            .from("app_secrets")
            .upsert({ key, value: JSON.stringify(fingerprint) }, { onConflict: "key" });
          if (error) continue;
          registry.remember({ ...claim, fingerprint });
          hydrated++;
        } catch {
          /* one inaccessible photo never cancels the news cycle */
        }
      }
    }),
  );
  return hydrated;
}
