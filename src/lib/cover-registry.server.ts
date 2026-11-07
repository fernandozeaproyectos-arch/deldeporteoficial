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
      if (claim.status === "published" && (missing || duplicate || !claim.fingerprint || claim.needsRepair))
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
    let query = client.from("app_secrets").select("key").like("key","cover-repair:%").order("key").limit(500);
    if (lastRepairKey) query=query.gt("key",lastRepairKey);
    const {data,error}=await query;
    if (error || !data?.length) break;
    for(const row of data) repairIds.add(row.key.slice("cover-repair:".length));
    lastRepairKey=data.at(-1)!.key;
    if(data.length<500) break;
  }
  for(const claim of claims) claim.needsRepair=repairIds.has(claim.id);
  const signal = AbortSignal.timeout(15_000);
  let cursor = 0;
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (cursor < claims.length) {
        const claim = claims[cursor++]!;
        if (!claim.image_url || isFallbackCover(claim.image_url)) continue;
        claim.fingerprint = fingerprintFromUrl(claim.image_url) ?? undefined;
        if (claim.fingerprint) continue;
        try {
          const key = `cover-fingerprint:${await imageHash(new TextEncoder().encode(claim.image_url))}`;
          const { data: cached } = await client
            .from("app_secrets")
            .select("value")
            .eq("key", key)
            .maybeSingle();
          if (cached?.value) {
            const parsed = JSON.parse(cached.value) as CoverFingerprint;
            if (
              /^[a-f0-9]{64}$/.test(parsed.sha256) &&
              parsed.visual?.length &&
              parsed.visual.every((hash) => /^[a-f0-9]{16}$/.test(hash))
            ) {
              claim.fingerprint = parsed;
              continue;
            }
          }
          if (signal.aborted) continue;
          const response = await fetch(claim.image_url, {
            headers: { accept: "image/jpeg,image/png;q=0.9" },
            signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]),
          });
          if (!response.ok) continue;
          claim.fingerprint = await coverFingerprint(await verifiablePhoto(claim.image_url,new Uint8Array(await response.arrayBuffer()),response.headers.get("content-type"),fetch,signal));
          await client
            .from("app_secrets")
            .upsert({ key, value: JSON.stringify(claim.fingerprint) }, { onConflict: "key" });
        } catch {
          /* unknown pixels keep publication in review, never silently approve */
        }
      }
    }),
  );
  return new CoverRegistry(claims);
}
