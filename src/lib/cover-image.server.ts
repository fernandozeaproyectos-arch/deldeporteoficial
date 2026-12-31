import { verifiablePhoto } from "./cover-photo.server";
// A story needs its own verified photo. Missing/duplicate photos remain in review.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  extractMainImageCandidates,
  imageCandidateProblem,
  normalizeImageUrl,
  validateImageBytes,
  type ImageCandidate,
} from "./cover-image";
import { SITE_ORIGIN } from "./cover-fallback";
import {
  coverFingerprint,
  fingerprintSuffix,
  type CoverFingerprint,
} from "./cover-fingerprint.server";
import { loadCoverRegistry, type CoverRegistry } from "./cover-registry.server";
const UA = "Mozilla/5.0 (compatible; DelDeporte/1.0)";
export interface CoverResult {
  image_url: string | null;
  image_original_url: string | null;
  image_source_url: string | null;
  image_credit: string;
  image_caption: string;
  image_status: "stored" | "missing" | "suspicious_duplicate";
  image_rejection_reason: string | null;
  image_checked_at: string;
  fingerprint?: CoverFingerprint;
}
function missing(reason: string, duplicate = false): CoverResult {
  return {
    image_url: null,
    image_original_url: null,
    image_source_url: null,
    image_credit: "",
    image_caption: "",
    image_status: duplicate ? "suspicious_duplicate" : "missing",
    image_rejection_reason: reason,
    image_checked_at: new Date().toISOString(),
  };
}
export async function resolveCover(input: {
  pageUrl: string;
  category: string;
  credit: string;
  html?: string | null;
  signal?: AbortSignal;
  articleId?: string;
  registry?: CoverRegistry;
  candidates?: ImageCandidate[];
  imageUrls?: string[];
  client?: typeof supabaseAdmin;
  fetchImpl?: typeof fetch;
}): Promise<CoverResult> {
  const client = input.client ?? supabaseAdmin;
  const doFetch = input.fetchImpl ?? fetch;
  const signal = input.signal ?? AbortSignal.timeout(12_000);
  const registry = input.registry ?? (await loadCoverRegistry(client));
  let html = input.html ?? null;
  const rejections: string[] = [];
  if (!html && !input.candidates?.length) {
    try {
      const response = await doFetch(input.pageUrl, {
        headers: { "user-agent": UA, accept: "text/html" },
        signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      });
      if (response.ok) html = await response.text();
      else rejections.push(`La fuente respondió HTTP ${response.status}.`);
    } catch {
      rejections.push("No se pudo leer la página original.");
    }
  }
  const candidates = [
    ...(input.candidates ?? []),
    ...(html ? extractMainImageCandidates(html, input.pageUrl) : []),
  ];
  for (const url of input.imageUrls ?? []) {
    const normalized = normalizeImageUrl(url, input.pageUrl);
    if (normalized && !/\/respaldo\//.test(normalized))
      candidates.push({ url: normalized, origin: "feed" });
  }
  const seen = new Set<string>();
  let duplicate = false;
  for (const candidate of candidates) {
    if (signal.aborted) break;
    if (seen.has(candidate.url)) continue;
    seen.add(candidate.url);
    const candidateProblem = imageCandidateProblem(candidate.url);
    if (candidateProblem) {
      rejections.push(`${candidate.origin}: ${candidateProblem}`);
      continue;
    }
    try {
      const response = await doFetch(candidate.url, {
        headers: { "user-agent": UA, accept: "image/jpeg,image/png;q=0.9", referer: input.pageUrl },
        signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
      });
      if (!response.ok) {
        rejections.push(`${candidate.origin}: HTTP ${response.status}.`);
        continue;
      }
      const redirectedProblem = imageCandidateProblem(response.url || candidate.url);
      if (redirectedProblem) {
        rejections.push(`${candidate.origin}: ${redirectedProblem}`);
        continue;
      }
      const bytes = await verifiablePhoto(candidate.url,new Uint8Array(await response.arrayBuffer()),response.headers.get("content-type"),doFetch,signal);
      const verdict = validateImageBytes(bytes, response.headers.get("content-type"));
      if (!verdict.ok) {
        rejections.push(verdict.reason);
        continue;
      }
      const fingerprint = await coverFingerprint(bytes);
      const reason = registry.reason(candidate.url, fingerprint, input.articleId);
      if (reason) {
        duplicate = true;
        rejections.push(reason);
        continue;
      }
      const ext = verdict.type === "png" ? "png" : verdict.type === "webp" ? "webp" : "jpg";
      const path = `${crypto.randomUUID()}/${Date.now()}-${fingerprintSuffix(fingerprint)}.${ext}`;
      const { error } = await client.storage
        .from("article-images")
        .upload(path, bytes, { contentType: `image/${verdict.type}`, upsert: false });
      if (error) {
        rejections.push("No se pudo almacenar la fotografía verificada.");
        continue;
      }
      return {
        image_url: `${SITE_ORIGIN}/api/public/article-image?path=${encodeURIComponent(path)}`,
        image_original_url: candidate.url,
        image_source_url: candidate.url,
        image_credit: input.credit,
        image_caption: `Imagen difundida por ${input.credit}.`,
        image_status: "stored",
        image_rejection_reason: null,
        image_checked_at: new Date().toISOString(),
        fingerprint,
      };
    } catch (error) {
      rejections.push(
        error instanceof Error ? error.message : "No se pudo verificar la fotografía.",
      );
    }
  }
  const result = missing(
    [...new Set(rejections)].join(" ") ||
      "La fuente no aporta una fotografía distinta y verificable.",
    duplicate,
  );
  result.image_original_url = candidates[0]?.url ?? null;
  result.image_source_url = result.image_original_url;
  return result;
}

/** Manual CMS publication obeys the same pixel-level exclusivity rule. */
export async function exclusiveCoverProblem(
  url: string | null | undefined,
  registry: CoverRegistry,
  articleId?: string,
  existingPublication = false,
  /** Notas propias: si la foto no se puede descargar o leer, no se bloquea; sí se bloquea si está repetida. */
  lenient = false,
): Promise<string | null> {
  if (!url || /\/respaldo\//.test(url))
    return "Falta la foto de portada: súbela con «Subir imagen» o arrástrala al recuadro de portada.";
  try {
    const response = await fetch(url, {
      headers: { accept: "image/jpeg,image/png;q=0.9" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return lenient ? null : `No se pudo descargar la portada (el sitio respondió ${response.status}). Descarga la foto y súbela con «Subir imagen».`;
    const type = response.headers.get("content-type") ?? "";
    if (/text\/html|application\/xhtml/i.test(type))
      return lenient ? "El enlace de la portada es de una página web, no de una imagen. Sube la foto con «Subir imagen»." : "El enlace es de una página web, no de una imagen. Descarga la foto y súbela con «Subir imagen» (o usa «Copiar dirección de la imagen»).";
    const bytes = await verifiablePhoto(url,new Uint8Array(await response.arrayBuffer()),response.headers.get("content-type"));
    const verdict = validateImageBytes(bytes, response.headers.get("content-type"));
    if (!verdict.ok && !(existingPublication && verdict.reason.startsWith("miniatura"))) return verdict.reason;
    return registry.reason(url, await coverFingerprint(bytes), articleId);
  } catch (error) {
    if (lenient) return null;
    const detail = error instanceof Error && error.message ? ` (${error.message})` : "";
    return `No se pudo leer la fotografía de ese enlace${detail}. Descarga la foto y súbela con «Subir imagen».`;
  }
}
