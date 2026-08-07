// ─────────────────────────────────────────────────────────────────────────────
// Portadas e Historias de Instagram DelDeporte.
// El diseño se compone como SVG (foto + categoría + TITULAR + logo) y se
// rasteriza a JPEG con el CDN de imágenes wsrv.nl, que es el que Instagram
// descarga. No usa IA, no consume créditos y no depende de WebAssembly
// (el runtime de producción no permite compilar wasm en caliente).
// ─────────────────────────────────────────────────────────────────────────────

import { Buffer } from "node:buffer";
import { LOGO_WHITE_B64 } from "./ig-logo";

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
  const base = `https://wsrv.nl/?url=${encodeURIComponent(url.replace(/^https?:\/\//, ""))}&output=jpg&q=88`;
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

/** Reparte el titular en líneas según un ancho máximo aproximado. */
function wrap(text: string, fontSize: number, maxWidth: number, maxLines: number): string[] {
  const perChar = fontSize * 0.62; // bold en mayúsculas
  const maxChars = Math.max(8, Math.floor(maxWidth / perChar));
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length === maxLines) break;
    } else {
      cur = next;
    }
  }
  if (lines.length < maxLines && cur) lines.push(cur);
  if (lines.length === maxLines) {
    const consumed = lines.join(" ").length;
    if (consumed < text.length - 1) {
      const last = lines[maxLines - 1]!;
      lines[maxLines - 1] = `${last.slice(0, Math.max(0, maxChars - 1)).replace(/[\s,.;:]+$/, "")}…`;
    }
  }
  return lines;
}

function tspans(lines: string[], x: number, y: number, lh: number, size: number, fill = "#ffffff"): string {
  return lines
    .map(
      (l, i) =>
        `<text x="${x}" y="${y + i * lh}" font-family="${FONT}" font-size="${size}" font-weight="bold" fill="${fill}">${esc(l)}</text>`,
    )
    .join("\n  ");
}

function chip(x: number, y: number, label: string): string {
  const t = label.replace(/-/g, " ").toUpperCase();
  const w = Math.max(120, t.length * 17 + 44);
  return `<rect x="${x}" y="${y}" width="${w}" height="48" rx="6" fill="${GOLD}"/>
  <text x="${x + 22}" y="${y + 34}" font-family="${FONT}" font-size="24" font-weight="bold" letter-spacing="2" fill="${INK}">${esc(t)}</text>`;
}

const logoTag = (x: number, y: number, w: number, h: number) =>
  `<image href="data:image/png;base64,${LOGO_WHITE_B64}" xlink:href="data:image/png;base64,${LOGO_WHITE_B64}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMaxYMax meet"/>`;

/**
 * Feed 4:5: foto completa arriba (sin recorte, con fondo desenfocado),
 * bloque editorial abajo con categoría, TITULAR y logo.
 */
function coverSvg(photo: string, blur: string, title: string, category: string): string {
  const photoH = 800;
  const pad = 64;
  const lines = wrap(title.toUpperCase(), 56, COVER_W - pad * 2, 4);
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
  ${chip(pad, photoH + 50, category)}
  ${tspans(lines, pad, photoH + 190, 72, 56)}
  <text x="${pad}" y="${COVER_H - 66}" font-family="${FONT}" font-size="28" font-weight="bold" letter-spacing="4" fill="${GOLD}">DELDEPORTE.COM</text>
  ${logoTag(COVER_W - 280 - pad, COVER_H - 112, 280, 84)}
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
  const pad = 36;
  const lines = wrap(title.toUpperCase(), 46, cardW - pad * 2, 4);
  const chipY = photoY + photoH + 40;
  const titleY = chipY + 100;
  const cardBottom = titleY + lines.length * 58 + 90;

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
  ${tspans(lines, cardX + pad, titleY, 58, 46)}
  <text x="${cardX + pad}" y="${cardBottom - 34}" font-family="${FONT}" font-size="24" font-weight="bold" letter-spacing="4" fill="#ffffff" opacity="0.85">DELDEPORTE</text>
  <text x="${cardX + cardW - pad}" y="${cardBottom - 34}" text-anchor="end" font-family="${FONT}" font-size="24" font-weight="bold" fill="${GOLD}">deldeporte.com</text>

  <rect x="230" y="${cardBottom + 70}" width="620" height="96" rx="48" fill="${GOLD}"/>
  <text x="540" y="${cardBottom + 130}" text-anchor="middle" font-family="${FONT}" font-size="30" font-weight="bold" letter-spacing="2" fill="${INK}">VER LA PUBLICACIÓN EN EL PERFIL</text>
  <text x="540" y="${cardBottom + 230}" text-anchor="middle" font-family="${FONT}" font-size="32" font-weight="bold" fill="#ffffff">@deldeporte.oficial</text>
  ${logoTag(STORY_W - 320, STORY_H - 150, 260, 78)}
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
  return `https://wsrv.nl/?url=${encodeURIComponent(svgUrl.replace(/^https?:\/\//, ""))}&w=${w}&h=${h}&fit=cover&output=jpg&q=92`;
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
