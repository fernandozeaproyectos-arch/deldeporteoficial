import { coverAssetKey } from "./cover-uniqueness";
import type { CoverFingerprint } from "./cover-fingerprint.server";

interface Indexed {
  image_url: string | null;
  image_original_url: string | null;
  image_source_url: string | null;
  fingerprint?: CoverFingerprint;
}
/** Two photographs are the same up to this many different bits (see visuallyRepeated). */
const MAX_DISTANCE = 6;

const storedPrefix = (url: string | null) => {
  try {
    return url ? decodeURIComponent(url).match(/-([a-f0-9]{16})\.(?:jpe?g|png|webp)/)?.[1] : undefined;
  } catch {
    return undefined;
  }
};
/** 64 bits cut into 7 pieces: with 6 different bits or fewer, at least one piece is identical. */
function pieces(hash: string): string[] {
  if (!/^[0-9a-f]{16}$/.test(hash)) return [];
  const bits = BigInt(`0x${hash}`);
  return Array.from({ length: MAX_DISTANCE + 1 }, (_, i) => `v${i}:${(bits >> BigInt(i * 9)) & (i === MAX_DISTANCE ? 0x3ffn : 0x1ffn)}`);
}

/**
 * Finds the few covers that could match a photograph, instead of walking the whole archive.
 * It never decides: whoever asks compares the candidates with the full rule.
 */
export class CoverIndex<T extends Indexed> {
  private buckets = new Map<string, T | T[]>();

  private keys(item: Indexed): string[] {
    const urls = new Set([item.image_url, item.image_original_url, item.image_source_url]);
    const keys: string[] = [];
    for (const url of urls) {
      const key = coverAssetKey(url);
      if (key) keys.push(`u:${key}`);
    }
    const prefix = storedPrefix(item.image_url);
    if (prefix) keys.push(`s:${prefix}`);
    if (item.fingerprint) {
      keys.push(`s:${item.fingerprint.sha256.slice(0, 16)}`);
      for (const hash of item.fingerprint.visual) keys.push(...pieces(hash));
    }
    return [...new Set(keys)];
  }
  add(item: T) {
    for (const key of this.keys(item)) {
      const current = this.buckets.get(key);
      if (current === undefined) this.buckets.set(key, item);
      else if (Array.isArray(current)) current.push(item);
      else this.buckets.set(key, [current, item]);
    }
  }
  remove(item: T) {
    for (const key of this.keys(item)) {
      const current = this.buckets.get(key);
      if (current === item) this.buckets.delete(key);
      else if (Array.isArray(current)) this.buckets.set(key, current.filter((other) => other !== item));
    }
  }
  /** Same file address, whatever its size, crop or tracking. Exact: needs no further comparison. */
  hasAddress(item: Indexed): boolean {
    return [item.image_url, item.image_original_url, item.image_source_url].some((url) => {
      const key = coverAssetKey(url);
      const found = key && this.buckets.get(`u:${key}`);
      return Array.isArray(found) ? found.length > 0 : Boolean(found);
    });
  }
  candidates(item: Indexed): Set<T> {
    const found = new Set<T>();
    for (const key of this.keys(item)) {
      const current = this.buckets.get(key);
      if (Array.isArray(current)) for (const other of current) found.add(other);
      else if (current) found.add(current);
    }
    return found;
  }
}
