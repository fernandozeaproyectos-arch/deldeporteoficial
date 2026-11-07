// Descarga ÚNICA, validación y almacenamiento propio de la portada.
// Nunca bloquea una nota: sin imagen válida se asigna el respaldo neutral.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { extractMainImageCandidates, imageHash, validateImageBytes } from "./cover-image";
import { FALLBACK_CAPTION, FALLBACK_CREDIT, fallbackCoverUrl, SITE_ORIGIN } from "./cover-fallback";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

export interface CoverResult {
  image_url: string;
  image_original_url: string | null;
  image_source_url: string | null;
  image_credit: string;
  image_caption: string;
  image_status: "stored" | "fallback" | "suspicious_duplicate";
  image_rejection_reason: string | null;
  image_checked_at: string;
}

function fallback(category: string, reason: string, status: CoverResult["image_status"] = "fallback"): CoverResult {
  return {
    image_url: fallbackCoverUrl(category),
    image_original_url: null,
    image_source_url: null,
    image_credit: FALLBACK_CREDIT,
    image_caption: FALLBACK_CAPTION,
    image_status: status,
    image_rejection_reason: reason.slice(0, 300),
    image_checked_at: new Date().toISOString(),
  };
}

/**
 * Extrae la imagen principal de la página ORIGINAL, la valida con una sola
 * solicitud, detecta fotos repetidas en hechos distintos y la guarda en el
 * almacenamiento propio. `html` permite reutilizar una página ya descargada.
 */
export async function resolveCover(input: {
  pageUrl: string;
  category: string;
  credit: string;
  html?: string | null;
  signal?: AbortSignal;
}): Promise<CoverResult> {
  let html = input.html ?? null;
  if (!html) {
    try {
      const res = await fetch(input.pageUrl, { headers: { "user-agent": UA, accept: "text/html" }, signal: input.signal ? AbortSignal.any([input.signal, AbortSignal.timeout(9000)]) : AbortSignal.timeout(9000) });
      if (!res.ok) return fallback(input.category, `página fuente respondió ${res.status}`);
      html = (await res.text()).slice(0, 600_000);
    } catch (e) {
      return fallback(input.category, `página fuente inaccesible: ${String((e as Error)?.message ?? e)}`);
    }
  }
  const candidates = extractMainImageCandidates(html, input.pageUrl);
  if (candidates.length === 0) return fallback(input.category, "la página no declara imagen principal");

  const rejections: string[] = [];
  for (const c of candidates.slice(0, 3)) {
    if (input.signal?.aborted) break;
    try {
      const res = await fetch(c.url, { headers: { "user-agent": UA, accept: "image/*", referer: input.pageUrl }, signal: input.signal ? AbortSignal.any([input.signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000) });
      if (!res.ok) { rejections.push(`${c.origin}: HTTP ${res.status}`); continue; }
      const bytes = new Uint8Array(await res.arrayBuffer());
      const verdict = validateImageBytes(bytes, res.headers.get("content-type"));
      if (!verdict.ok) { rejections.push(`${c.origin}: ${verdict.reason}`); continue; }

      const hash = (await imageHash(bytes)).slice(0, 16);
      // Foto repetida en una nota de OTRO hecho (otra fuente): sospechosa.
      const { data: dup } = await supabaseAdmin
        .from("articles")
        .select("id, source_url")
        .ilike("image_url", `%-${hash}.%`)
        .limit(5);
      if ((dup ?? []).some((d: any) => d.source_url && d.source_url !== input.pageUrl)) {
        return fallback(input.category, `fotografía repetida en otra nota (${hash})`, "suspicious_duplicate");
      }

      const ext = verdict.type === "png" ? "png" : verdict.type === "webp" ? "webp" : "jpg";
      const path = `${crypto.randomUUID()}/${Date.now()}-${hash}.${ext}`;
      const { error } = await supabaseAdmin.storage
        .from("article-images")
        .upload(path, bytes, { contentType: `image/${verdict.type}`, upsert: false });
      if (error) return fallback(input.category, `no se pudo almacenar: ${error.message}`);
      return {
        image_url: `${SITE_ORIGIN}/api/public/article-image?path=${encodeURIComponent(path)}`,
        image_original_url: c.url,
        image_source_url: c.url,
        image_credit: input.credit,
        image_caption: `Imagen difundida por ${input.credit}.`,
        image_status: "stored",
        image_rejection_reason: rejections.length ? rejections.join("; ").slice(0, 300) : null,
        image_checked_at: new Date().toISOString(),
      };
    } catch (e) {
      rejections.push(`${c.origin}: ${String((e as Error)?.message ?? e)}`);
    }
  }
  return fallback(input.category, rejections.join("; ") || "sin imagen válida");
}
