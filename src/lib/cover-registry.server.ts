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
import { imageCandidateProblem, imageHash } from "./cover-image";
import { CoverIndex } from "./cover-index";

type Client = typeof supabaseAdmin;
export interface CoverClaim {
  id: string;
  is_original?: boolean;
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
  image_rejection_reason?: string | null;
  image_checked_at?: string | null;
  fingerprint?: CoverFingerprint;
  needsRepair?: boolean;
}
export class CoverRegistry {
  private byId = new Map<string, CoverClaim>();
  private order = new Map<string, number>();
  private next = 0;
  private index: CoverIndex<CoverClaim> | null = null;
  constructor(claims: CoverClaim[]) {
    for (const claim of claims) {
      this.byId.set(claim.id, claim);
      this.order.set(claim.id, this.next++);
    }
  }
  /** Every known cover, oldest entry first; a remembered one goes to the end. */
  get claims(): CoverClaim[] {
    return [...this.byId.values()];
  }
  find(id: string) {
    return this.byId.get(id);
  }
  private lookup() {
    if (!this.index) {
      this.index = new CoverIndex();
      for (const claim of this.byId.values()) this.index.add(claim);
    }
    return this.index;
  }
  reason(url: string, fingerprint: CoverFingerprint, articleId?: string): string | null {
    const key = coverAssetKey(url);
    const candidates = [...this.lookup().candidates({ image_url: url, image_original_url: null, image_source_url: null, fingerprint })]
      .sort((a, b) => this.order.get(a.id)! - this.order.get(b.id)!);
    for (const claim of candidates) {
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
    return null;
  }
  remember(claim: CoverClaim) {
    const previous = this.byId.get(claim.id);
    if (previous) this.index?.remove(previous);
    this.byId.delete(claim.id);
    this.byId.set(claim.id, claim);
    this.order.set(claim.id, this.next++);
    this.index?.add(claim);
  }
  repairTargets() {
    const seen = new CoverIndex<CoverClaim>();
    const targets: CoverClaim[] = [];
    for (const claim of [...this.claims].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
      const missing = !claim.image_url || isFallbackCover(claim.image_url);
      // Only published newsroom stories can need a repair; the rest just occupy their photograph.
      if (claim.is_original || claim.status !== "published") {
        if (!missing) seen.add(claim);
        continue;
      }
      const fingerprint = claim.fingerprint;
      const duplicate =
        seen.hasAddress(claim) ||
        (fingerprint !== undefined &&
          [...seen.candidates(claim)].some(
            (previous) => previous.fingerprint && visuallyRepeated(fingerprint, previous.fingerprint),
          ));
      const unrelated = [
        claim.image_url,
        claim.image_original_url,
        claim.image_source_url,
      ].some((url) => url && imageCandidateProblem(url));
      if (
        missing || duplicate || unrelated || claim.needsRepair
      )
        targets.push(claim);
      if (!missing) seen.add(claim);
    }
    return targets;
  }
}
/** Only published stories can be repaired, so only they need their text fields in memory. */
const LEAN = "id,is_original,image_url,image_original_url,image_source_url,status,created_at";
const FULL = `${LEAN},source_url,category,title,updated_at,review_reason,image_rejection_reason,image_checked_at`;
async function loadClaims(client: Client, published: boolean): Promise<CoverClaim[]> {
  const claims: CoverClaim[] = [];
  let after: string | null = null;
  while (true) {
    const source = client.from("articles").select(published ? FULL : LEAN);
    let query = (published ? source.eq("status", "published") : source.neq("status", "published"))
      .order("id", { ascending: true })
      .limit(1000);
    if (after) query = query.gt("id", after);
    const { data, error } = await query;
    if (error) throw new Error("No se pudo verificar la exclusividad de las portadas.");
    const rows = (data ?? []) as unknown as CoverClaim[];
    for (const row of rows) {
      // Most rows repeat the same address: keep a single copy of the text.
      if (row.image_original_url === row.image_url) row.image_original_url = row.image_url;
      if (row.image_source_url === row.image_original_url) row.image_source_url = row.image_original_url;
      claims.push(row);
    }
    // The server may cap a page below the requested size, never below 500.
    if (rows.length < 500) return claims;
    after = rows.at(-1)!.id;
  }
}
/** Existing table/cache only: no schema changes or image providers. */
export async function loadCoverRegistry(client: Client): Promise<CoverRegistry> {
  const [published, others] = await Promise.all([loadClaims(client, true), loadClaims(client, false)]);
  const claims = [...published, ...others];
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
