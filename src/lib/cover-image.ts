// ─────────────────────────────────────────────────────────────────────────────
// EXTRACCIÓN Y VALIDACIÓN DETERMINISTA DE LA IMAGEN PRINCIPAL (sin IA, sin
// buscadores). Sólo se lee la MISMA página original de la nota.
// Orden: JSON-LD NewsArticle/Article → og:image → twitter:image → primera
// imagen de la figura principal del artículo.
// ─────────────────────────────────────────────────────────────────────────────

const TRACKING = /^(utm_[a-z]+|fbclid|gclid|mc_cid|mc_eid|ocid|cmpid|ref|ref_src|_ga)$/i;
const BAD_IMAGE_TEXT =
  /(logo|icon|avatar|sprite|placeholder|default[-_]?image|blank|favicon|author|autor|perfil|profile|badge|banner-ad|publicidad|advert|thumb(nail)?s?\/|\/thumb[-_]|pixel|spacer)/i;
const PROMO_IMAGE_TEXT =
  /(images\.vix\.com\/prd\/videos\/|vix\s*micro|arrepentimiento\s+tras\s+el\s+divorcio)/i;

/** Rechaza promociones y recursos de interfaz aunque lleguen codificados dentro
 * de otra URL (por ejemplo, el proxy de imágenes de TUDN). */
export function imageCandidateProblem(url: string): string | null {
  let fingerprint = url;
  for (let i = 0; i < 3; i += 1) {
    try {
      const decoded = decodeURIComponent(fingerprint);
      if (decoded === fingerprint) break;
      fingerprint = decoded;
    } catch {
      break;
    }
  }
  if (PROMO_IMAGE_TEXT.test(fingerprint))
    return "La imagen pertenece a una promoción de video y no acredita relación con la noticia.";
  if (BAD_IMAGE_TEXT.test(fingerprint))
    return "La imagen es un recurso de interfaz, no una fotografía editorial.";
  return null;
}

/** &amp; / &#38; / &#038; → &, rutas relativas, espacios y seguimiento. */
export function normalizeImageUrl(raw: string | null | undefined, base?: string): string | null {
  if (!raw) return null;
  let s = String(raw)
    .trim()
    .replace(/&#0*38;/g, "&")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/g, "")
    .replace(/[\s<>"']/g, (c) => (c === " " ? "%20" : ""));
  if (s.startsWith("//")) s = `https:${s}`;
  try {
    const u = new URL(s, base);
    if (!/^https?:$/.test(u.protocol)) return null;
    for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
    return u.toString();
  } catch {
    return null;
  }
}

function jsonLdImages(html: string): string[] {
  const out: string[] = [];
  const blocks = html.match(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi) ?? [];
  const pick = (img: unknown): string | null => {
    if (!img) return null;
    if (typeof img === "string") return img;
    if (Array.isArray(img)) return pick(img[0]);
    if (typeof img === "object") return (img as any).url ?? (img as any).contentUrl ?? null;
    return null;
  };
  const visit = (node: any) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(visit);
    const type = [].concat(node["@type"] ?? []).join(" ");
    if (/(NewsArticle|Article|ReportageNewsArticle|BlogPosting)/.test(type)) {
      for (const entry of Array.isArray(node.image) ? node.image : [node.image]) {
        const u = pick(entry);
        if (u) out.push(u);
      }
    }
    if (node["@graph"]) visit(node["@graph"]);
  };
  for (const b of blocks) {
    const body = b.replace(/^<script[^>]*>/i, "").replace(/<\/script>$/i, "");
    try {
      visit(JSON.parse(body));
    } catch {
      /* JSON-LD inválido */
    }
  }
  return out;
}

function meta(html: string, attr: "property" | "name", key: string): string | null {
  const a = new RegExp(`<meta[^>]+${attr}=["']${key}["'][^>]+content=["']([^"']+)["']`, "i").exec(html);
  if (a) return a[1]!;
  const b = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+${attr}=["']${key}["']`, "i").exec(html);
  return b?.[1] ?? null;
}

/** Primera imagen DENTRO de la figura principal del <article> (nunca relacionadas/pies). */
function mainFigureImages(html: string): string[] {
  const article = /<article[\s\S]*?<\/article>/i.exec(html)?.[0];
  if (!article) return [];
  const body = article.replace(/<(aside|nav|footer)\b[\s\S]*?<\/\1>/gi, "");
  return [...body.matchAll(/<figure[\s\S]*?<\/figure>/gi)].flatMap(figure => {
    if (/related|relacionad|advert|sponsor/i.test(figure[0])) return [];
    return [...figure[0].matchAll(/<img[^>]+(?:data-src|src)=["']([^"']+)["']/gi)].map(image => image[1]!);
  });
}

export interface ImageCandidate {
  url: string;
  origin: "json-ld" | "og:image" | "twitter:image" | "figure" | "feed";
}

/** Candidatas ordenadas por prioridad, ya normalizadas y sin logotipos. */
export function extractMainImageCandidates(html: string, pageUrl: string): ImageCandidate[] {
  const raw: Array<[string | null, ImageCandidate["origin"]]> = [
    ...jsonLdImages(html).map((u) => [u, "json-ld"] as [string, ImageCandidate["origin"]]),
    [meta(html, "property", "og:image:secure_url") ?? meta(html, "property", "og:image"), "og:image"],
    [meta(html, "name", "twitter:image") ?? meta(html, "name", "twitter:image:src"), "twitter:image"],
    ...mainFigureImages(html).map(url => [url, "figure"] as [string, ImageCandidate["origin"]]),
  ];
  const seen = new Set<string>();
  const out: ImageCandidate[] = [];
  for (const [u, origin] of raw) {
    const n = normalizeImageUrl(u, pageUrl);
    if (!n || seen.has(n) || imageCandidateProblem(n)) continue;
    seen.add(n);
    out.push({ url: n, origin });
  }
  return out;
}

/** Dimensiones leídas de la cabecera binaria (JPEG, PNG, WebP, GIF). */
export function imageDimensions(bytes: Uint8Array): { width: number; height: number; type: string } | null {
  const b = bytes;
  if (b.length < 24) return null;
  if (b[0] === 0x89 && b[1] === 0x50) {
    const dv = new DataView(b.buffer, b.byteOffset);
    return { width: dv.getUint32(16), height: dv.getUint32(20), type: "png" };
  }
  if (b[0] === 0x47 && b[1] === 0x49) return { width: b[6]! | (b[7]! << 8), height: b[8]! | (b[9]! << 8), type: "gif" };
  if (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) {
    const tag = String.fromCharCode(b[12]!, b[13]!, b[14]!, b[15]!);
    if (tag === "VP8X") return { width: 1 + (b[24]! | (b[25]! << 8) | (b[26]! << 16)), height: 1 + (b[27]! | (b[28]! << 8) | (b[29]! << 16)), type: "webp" };
    if (tag === "VP8 ") return { width: (b[26]! | (b[27]! << 8)) & 0x3fff, height: (b[28]! | (b[29]! << 8)) & 0x3fff, type: "webp" };
    if (tag === "VP8L") {
      const n = b[21]! | (b[22]! << 8) | (b[23]! << 16) | (b[24]! << 24);
      return { width: (n & 0x3fff) + 1, height: ((n >> 14) & 0x3fff) + 1, type: "webp" };
    }
    return null;
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1]!;
      const len = (b[i + 2]! << 8) | b[i + 3]!;
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        return { height: (b[i + 5]! << 8) | b[i + 6]!, width: (b[i + 7]! << 8) | b[i + 8]!, type: "jpeg" };
      }
      i += 2 + len;
    }
  }
  return null;
}

export type ImageVerdict = { ok: true; width: number; height: number; type: string; preferred: boolean } | { ok: false; reason: string };

/** Validación técnica de una imagen ya descargada. */
export function validateImageBytes(bytes: Uint8Array, contentType: string | null): ImageVerdict {
  if (!bytes.length) return { ok: false, reason: "archivo vacío" };
  if (contentType && !/^image\//i.test(contentType)) return { ok: false, reason: `Content-Type no es imagen (${contentType})` };
  const dim = imageDimensions(bytes);
  if (!dim) return { ok: false, reason: "no se pudo decodificar la imagen" };
  if (dim.type === "gif") return { ok: false, reason: "GIF no admitido como portada" };
  if (dim.width < 800 || dim.height < 450) return { ok: false, reason: `miniatura (${dim.width}x${dim.height})` };
  if (dim.height / dim.width > 1.1) return { ok: false, reason: `imagen vertical (${dim.width}x${dim.height})` };
  if (dim.width / dim.height > 3) return { ok: false, reason: `imagen demasiado panorámica (${dim.width}x${dim.height})` };
  return { ok: true, ...dim, preferred: dim.width >= 1200 && dim.height >= 630 };
}

/** Huella SHA-256 (hex) de la fotografía. */
export async function imageHash(bytes: Uint8Array): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", bytes as unknown as ArrayBuffer);
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
