// ─────────────────────────────────────────────────────────────────────────────
// Portadas e Historias de Instagram DelDeporte.
// El diseño se compone como SVG (foto + categoría + TITULAR + logo) y se
// rasteriza a JPEG con el CDN de imágenes wsrv.nl, que es el que Instagram
// descarga. No usa IA, no consume créditos y no depende de WebAssembly
// (el runtime de producción no permite compilar wasm en caliente).
// ─────────────────────────────────────────────────────────────────────────────

import { Buffer } from "node:buffer";
import { ISOTIPO_JPEG_B64 } from "./ig-logo";
import { polishHeadline, trimDanglingTail } from "./content-quality";

export const COVER_W = 1080;
export const COVER_H = 1350; // 4:5

export const STORY_W = 1080;
export const STORY_H = 1920; // 9:16

// Paleta de la web
const INK = "#04140b";
const INK_2 = "#0d3320";
const GREEN = "#2f9e5b";
const GOLD = "#e0ad3c";

const FONT = "DejaVu Sans, Liberation Sans, Arial, sans-serif";

const UA = "Mozilla/5.0 DelDeporte/1.0";

async function grab(url: string): Promise<{ ct: string; buf: ArrayBuffer } | null> {
  try {
    const res = await fetch(url, {
      headers: { "user-agent": UA },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return null;
    return { ct: res.headers.get("content-type") ?? "image/jpeg", buf: await res.arrayBuffer() };
  } catch {
    return null;
  }
}

/**
 * Normaliza la foto a JPEG con el proxy de imágenes y la incrusta como data URL.
 * `mode` = "contain" (foto completa, sin recorte ni zoom) o "blur" (fondo).
 */
async function fetchAsDataUrl(url: string, mode: "contain" | "blur", w: number, h: number): Promise<string> {
  const base = `https://wsrv.nl/?url=${encodeURIComponent(url)}&output=jpg&q=88`;
  const proxied =
    mode === "contain"
      ? `${base}&w=${w}&h=${h}&fit=inside&we`
      : `${base}&w=${w}&h=${h}&fit=cover&a=attention&blur=45`;
  let got = await grab(proxied);
  if (!got || !/jpeg|jpg|png/i.test(got.ct)) {
    const direct = await grab(url);
    if (direct && /jpeg|jpg|png|gif/i.test(direct.ct)) got = direct;
  }
  if (!got) throw new Error("portada: no se pudo descargar la foto");
  const b64 = Buffer.from(got.buf).toString("base64");
  return `data:${got.ct};base64,${b64}`;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ── Métrica de texto ────────────────────────────────────────────────────────
// Anchos aproximados (em) de DejaVu Sans Bold. Sirven para medir el titular
// ANTES de renderizarlo y garantizar que nunca se salga del área segura.
const W_DEFAULT = 0.72;
const W_MAP: Record<string, number> = {
  I: 0.36, J: 0.5, L: 0.6, T: 0.68, F: 0.61, E: 0.68, P: 0.68, B: 0.76, S: 0.7,
  A: 0.77, C: 0.76, D: 0.83, G: 0.83, H: 0.84, K: 0.78, M: 0.99, N: 0.84,
  O: 0.85, Q: 0.85, R: 0.77, U: 0.83, V: 0.77, W: 1.09, X: 0.77, Y: 0.73, Z: 0.7,
  " ": 0.35, ".": 0.37, ",": 0.37, ":": 0.4, ";": 0.4, "-": 0.42, "–": 0.7, "—": 1,
  "“": 0.5, "”": 0.5, '"': 0.55, "'": 0.31, "¿": 0.55, "?": 0.58, "¡": 0.37,
  "!": 0.37, "(": 0.46, ")": 0.46, "%": 1.14, "/": 0.46, "…": 1,
  "0": 0.7, "1": 0.7, "2": 0.7, "3": 0.7, "4": 0.7, "5": 0.7, "6": 0.7, "7": 0.7, "8": 0.7, "9": 0.7,
};

/** Ancho estimado en px de un texto en negrita al tamaño dado. */
function measure(text: string, fontSize: number): number {
  let em = 0;
  for (const ch of text) em += W_MAP[ch] ?? (ch >= "a" && ch <= "z" ? 0.65 : W_DEFAULT);
  return em * fontSize;
}

/** Corta una palabra demasiado larga en trozos que sí caben (último recurso). */
function splitLongWord(word: string, size: number, maxWidth: number): string[] {
  const out: string[] = [];
  let cur = "";
  for (const ch of word) {
    if (cur && measure(cur + ch, size) > maxWidth) {
      out.push(cur);
      cur = ch;
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

/** Reparte el titular en líneas midiendo el ancho real (wrap por palabra). */
function wrapMeasured(text: string, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const pieces = measure(w, size) > maxWidth ? splitLongWord(w, size, maxWidth) : [w];
    for (const p of pieces) {
      const next = cur ? `${cur} ${p}` : p;
      if (cur && measure(next, size) > maxWidth) {
        lines.push(cur);
        cur = p;
      } else cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Trunca por palabra completa con "…" sin exceder el ancho disponible. */
function truncateLine(line: string, size: number, maxWidth: number): string {
  let words = line.split(" ");
  while (words.length > 1 && measure(`${words.join(" ")}…`, size) > maxWidth) words.pop();
  let out = `${trimDanglingTail(words.join(" "))}…`;
  while (out.length > 2 && measure(out, size) > maxWidth) out = `${out.slice(0, -2)}…`;
  return out;
}

export type FittedText = { lines: string[]; size: number; lineHeight: number };

/**
 * Ajuste automático: reduce el tamaño de fuente dentro del rango hasta que el
 * titular quepa completo en `maxLines`. Si aun al mínimo no cabe, trunca de
 * forma inteligente. Garantiza que ninguna línea supere `maxWidth`.
 */
function fitText(
  text: string,
  maxWidth: number,
  maxLines: number,
  maxSize: number,
  minSize = 36,
  step = 2,
): FittedText {
  const clean = text.replace(/\s+/g, " ").trim();
  let fallback: FittedText | null = null;
  for (let size = maxSize; size >= minSize; size -= step) {
    const lines = wrapMeasured(clean, size, maxWidth);
    if (lines.length <= maxLines) return { lines, size, lineHeight: Math.round(size * 1.28) };
    if (size === minSize) {
      const kept = lines.slice(0, maxLines);
      kept[maxLines - 1] = truncateLine(kept[maxLines - 1]!, size, maxWidth);
      fallback = { lines: kept, size, lineHeight: Math.round(size * 1.28) };
    }
  }
  return fallback!;
}

/**
 * Validación final: ninguna línea puede exceder el ancho seguro. Si alguna lo
 * hace (métrica imprecisa en fuentes exóticas), se comprime tipográficamente
 * con textLength para que jamás se corte en el borde del canvas.
 */
function tspans(
  lines: string[],
  x: number,
  y: number,
  lh: number,
  size: number,
  maxWidth: number,
  fill = "#ffffff",
): string {
  return lines
    .map((l, i) => {
      const w = measure(l, size);
      const clamp = w > maxWidth ? ` textLength="${Math.round(maxWidth)}" lengthAdjust="spacingAndGlyphs"` : "";
      return `<text x="${x}" y="${y + i * lh}" font-family="${FONT}" font-size="${size}" font-weight="bold" fill="${fill}"${clamp}>${esc(l)}</text>`;
    })
    .join("\n  ");
}


/**
 * Ajuste dentro de una caja: además del ancho, la última línea del titular no
 * puede bajar de `bottom` (ahí van la marca y el logo). Devuelve también la
 * línea base de la primera línea.
 */
export function fitTextInBox(
  text: string,
  maxWidth: number,
  maxLines: number,
  maxSize: number,
  minSize: number,
  top: number,
  bottom: number,
): FittedText & { y: number } {
  const clean = text.replace(/\s+/g, " ").trim();
  for (let size = maxSize; size >= minSize; size -= 2) {
    const lineHeight = Math.round(size * 1.24);
    const lines = wrapMeasured(clean, size, maxWidth);
    const y = top + size;
    if (lines.length <= maxLines && y + (lines.length - 1) * lineHeight <= bottom) return { lines, size, lineHeight, y };
  }
  const size = minSize;
  const lineHeight = Math.round(size * 1.24);
  const y = top + size;
  const room = Math.max(1, Math.min(maxLines, Math.floor((bottom - y) / lineHeight) + 1));
  const lines = wrapMeasured(clean, size, maxWidth);
  const kept = lines.slice(0, room);
  if (lines.length > room) kept[room - 1] = truncateLine(kept[room - 1]!, size, maxWidth);
  return { lines: kept, size, lineHeight, y };
}

function chip(x: number, y: number, label: string): string {
  const t = label.replace(/-/g, " ").toUpperCase();
  const w = Math.max(120, t.length * 17 + 44);
  return `<rect x="${x}" y="${y}" width="${w}" height="48" rx="6" fill="${GOLD}"/>
  <text x="${x + 22}" y="${y + 34}" font-family="${FONT}" font-size="24" font-weight="bold" letter-spacing="2" fill="${INK}">${esc(t)}</text>`;
}

const logoTag = (x: number, y: number, w: number, h: number) =>
  `<image href="data:image/jpeg;base64,${ISOTIPO_JPEG_B64}" xlink:href="data:image/jpeg;base64,${ISOTIPO_JPEG_B64}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMaxYMax meet"/>`;

/**
 * Feed 4:5: foto completa arriba (sin recorte, con fondo desenfocado),
 * bloque editorial abajo con categoría, TITULAR y logo.
 */
export function coverSvg(photo: string, blur: string, title: string, category: string): string {
  const photoH = 800;
  const pad = 88; // ~8% de margen seguro a cada lado
  const maxW = COVER_W - pad * 2;
  // Categoría a la izquierda y DELDEPORTE.COM arriba a la derecha, en la misma fila;
  // el titular va debajo y nunca baja hasta el logo de la esquina inferior.
  const chipY = photoH + 46;
  const fit = fitTextInBox(polishHeadline(title, 170).toUpperCase(), maxW, 5, 56, 30, chipY + 84, COVER_H - 140);
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${COVER_W}" height="${COVER_H}" viewBox="0 0 ${COVER_W} ${COVER_H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${INK_2}"/>
      <stop offset="1" stop-color="${INK}"/>
    </linearGradient>
  </defs>
  <rect width="${COVER_W}" height="${COVER_H}" fill="url(#bg)"/>
  <svg x="0" y="0" width="${COVER_W}" height="${photoH}" viewBox="0 0 ${COVER_W} ${photoH}">
    <image href="${blur}" xlink:href="${blur}" x="0" y="0" width="${COVER_W}" height="${photoH}" preserveAspectRatio="xMidYMid slice" opacity="0.8"/>
    <image href="${photo}" xlink:href="${photo}" x="0" y="0" width="${COVER_W}" height="${photoH}" preserveAspectRatio="xMidYMid meet"/>
  </svg>
  <rect x="0" y="${photoH}" width="${COVER_W}" height="8" fill="${GREEN}"/>
  ${chip(pad, chipY, category)}
  <text x="${COVER_W - pad}" y="${chipY + 34}" text-anchor="end" font-family="${FONT}" font-size="26" font-weight="bold" letter-spacing="3" fill="${GOLD}">DELDEPORTE.COM</text>
  ${tspans(fit.lines, pad, fit.y, fit.lineHeight, fit.size, maxW)}
  ${logoTag(COVER_W - 96 - pad, COVER_H - 112, 96, 84)}
</svg>`;
}

/**
 * Historia 9:16: fondo de marca, llamado "toca el perfil" arriba,
 * tarjeta con foto + titular, botón y handle. Logo abajo a la derecha.
 */
function storySvg(photo: string, blur: string, title: string, category: string): string {
  const cardX = 80;
  const cardW = STORY_W - cardX * 2; // 920
  const photoY = 470;
  const photoH = 560;
  const pad = 40; // margen seguro dentro de la tarjeta
  const maxW = cardW - pad * 2;
  const fit = fitText(polishHeadline(title, 170).toUpperCase(), maxW, 5, 46, 28);
  const chipY = photoY + photoH + 40;
  const titleY = chipY + 100;
  const cardBottom = titleY + fit.lines.length * fit.lineHeight + 90;

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${STORY_W}" height="${STORY_H}" viewBox="0 0 ${STORY_W} ${STORY_H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="${INK_2}"/>
      <stop offset="1" stop-color="${INK}"/>
    </linearGradient>
  </defs>
  <rect width="${STORY_W}" height="${STORY_H}" fill="url(#bg)"/>

  <path d="M138 380 L138 250 M138 250 L104 288 M138 250 L172 288" stroke="${GOLD}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <text x="205" y="328" font-family="${FONT}" font-size="29" font-weight="bold" letter-spacing="2" fill="#ffffff">TOCA EL PERFIL PARA VER LA PUBLICACIÓN</text>

  <rect x="${cardX}" y="${photoY}" width="${cardW}" height="${cardBottom - photoY}" rx="10" fill="#ffffff" fill-opacity="0.06"/>
  <svg x="${cardX}" y="${photoY}" width="${cardW}" height="${photoH}" viewBox="0 0 ${cardW} ${photoH}">
    <image href="${blur}" xlink:href="${blur}" x="0" y="0" width="${cardW}" height="${photoH}" preserveAspectRatio="xMidYMid slice" opacity="0.8"/>
    <image href="${photo}" xlink:href="${photo}" x="0" y="0" width="${cardW}" height="${photoH}" preserveAspectRatio="xMidYMid meet"/>
  </svg>
  <rect x="${cardX}" y="${photoY + photoH}" width="${cardW}" height="8" fill="${GREEN}"/>
  ${chip(cardX + pad, chipY, category)}
  ${tspans(fit.lines, cardX + pad, titleY, fit.lineHeight, fit.size, maxW)}
  <text x="${cardX + pad}" y="${cardBottom - 34}" font-family="${FONT}" font-size="24" font-weight="bold" letter-spacing="4" fill="#ffffff" opacity="0.85">DELDEPORTE</text>
  <text x="${cardX + cardW - pad}" y="${cardBottom - 34}" text-anchor="end" font-family="${FONT}" font-size="24" font-weight="bold" fill="${GOLD}">deldeporte.com</text>

  <rect x="170" y="${cardBottom + 70}" width="740" height="96" rx="48" fill="${GOLD}"/>
  <text x="540" y="${cardBottom + 130}" text-anchor="middle" font-family="${FONT}" font-size="30" font-weight="bold" fill="${INK}">VER LA PUBLICACIÓN EN EL PERFIL</text>
  <text x="540" y="${cardBottom + 230}" text-anchor="middle" font-family="${FONT}" font-size="32" font-weight="bold" fill="#ffffff">@deldeporte.oficial</text>
  ${logoTag(STORY_W - 150, STORY_H - 150, 90, 78)}
</svg>`;
}

export type CoverMeta = { title?: string; category?: string };

/** SVG de la portada 4:5 (1080x1350) con foto, categoría, titular y logo. */
export async function buildCoverSvg(sourceUrl: string, meta: CoverMeta = {}): Promise<string> {
  const [photo, blur] = await Promise.all([
    fetchAsDataUrl(sourceUrl, "contain", COVER_W, 800),
    fetchAsDataUrl(sourceUrl, "blur", COVER_W, 800).catch(() => ""),
  ]);
  return coverSvg(photo, blur || photo, meta.title ?? "", meta.category ?? "deportes");
}

/** SVG de la historia 9:16 (1080x1920). */
export async function buildStorySvg(sourceUrl: string, meta: CoverMeta = {}): Promise<string> {
  const [photo, blur] = await Promise.all([
    fetchAsDataUrl(sourceUrl, "contain", 920, 560),
    fetchAsDataUrl(sourceUrl, "blur", 920, 560).catch(() => ""),
  ]);
  return storySvg(photo, blur || photo, meta.title ?? "", meta.category ?? "deportes");
}

const PUBLIC_ORIGIN = "https://deldeporte.com";

/** Rasteriza un SVG público a JPEG mediante el CDN de imágenes. */
function raster(svgUrl: string, w: number, h: number): string {
  return `https://wsrv.nl/?url=${encodeURIComponent(svgUrl)}&w=${w}&h=${h}&fit=cover&output=jpg&q=92`;
}

/** URL pública absoluta del SVG de la portada. */
export function coverSvgUrlForSlug(slug: string, origin = PUBLIC_ORIGIN): string {
  return `${origin.replace(/\/$/, "")}/api/public/ig-cover/${encodeURIComponent(slug)}.svg`;
}

/** URL pública absoluta del SVG de la historia. */
export function storySvgUrlForSlug(slug: string, origin = PUBLIC_ORIGIN): string {
  return `${origin.replace(/\/$/, "")}/api/public/ig-story/${encodeURIComponent(slug)}.svg`;
}

/** URL de imagen 4:5 lista para Instagram. */
export function coverUrlForSlug(slug: string, origin = PUBLIC_ORIGIN): string {
  return raster(coverSvgUrlForSlug(slug, origin), COVER_W, COVER_H);
}

/** URL de imagen 9:16 lista para Historias. */
export function storyUrlForSlug(slug: string, origin = PUBLIC_ORIGIN): string {
  return raster(storySvgUrlForSlug(slug, origin), STORY_W, STORY_H);
}
