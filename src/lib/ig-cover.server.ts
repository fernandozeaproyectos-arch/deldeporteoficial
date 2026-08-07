// ─────────────────────────────────────────────────────────────────────────────
// Portadas e Historias de Instagram DelDeporte.
// Toda imagen que sale a Instagram se normaliza al ratio correspondiente
// (feed 4:5 / historia 9:16), incluye el TITULAR de la nota y lleva SIEMPRE
// el logo de la web.
// El render es local (SVG → PNG con resvg-wasm): no usa IA ni consume créditos.
// ─────────────────────────────────────────────────────────────────────────────

import { Buffer } from "node:buffer";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { LOGO_WHITE_B64 } from "./ig-logo";

export const COVER_W = 1080;
export const COVER_H = 1350; // 4:5

export const STORY_W = 1080;
export const STORY_H = 1920; // 9:16

// Paleta de la web
const INK = "#04140b";
const INK_2 = "#0a2416";
const GREEN = "#2f9e5b";
const GOLD = "#e0ad3c";

let ready: Promise<void> | null = null;
function ensureWasm(origin: string): Promise<void> {
  if (!ready) {
    ready = (async () => {
      // 1) Módulo importado en build: única vía permitida en producción
      //    (el runtime no deja compilar wasm desde bytes en caliente).
      try {
        const mod = (await import("./resvg-wasm-module")).default;
        await initWasm(mod);
        return;
      } catch (e) {
        if (/already initialized/i.test(String(e))) return;
        // 2) Fallback para desarrollo local.
        const res = await fetch(new URL("/resvg.wasm", origin).toString());
        if (!res.ok) throw new Error(`resvg.wasm ${res.status}`);
        try {
          await initWasm(await res.arrayBuffer());
        } catch (e2) {
          if (!/already initialized/i.test(String(e2))) throw e2;
        }
      }
    })().catch((e: unknown) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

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
 * resvg sólo decodifica PNG/JPEG/GIF. Normalizamos la foto a JPEG con un proxy.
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

let fontBuf: Uint8Array | null = null;
async function ensureFont(origin: string): Promise<Uint8Array | null> {
  if (fontBuf) return fontBuf;
  try {
    const res = await fetch(new URL("/ig-font.ttf", origin).toString());
    if (!res.ok) return null;
    fontBuf = new Uint8Array(await res.arrayBuffer());
    return fontBuf;
  } catch {
    return null;
  }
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
  const perChar = fontSize * 0.6; // Open Sans Bold en mayúsculas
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
    const last = lines[maxLines - 1]!;
    const consumed = lines.join(" ").length;
    if (consumed < text.length - 1) {
      lines[maxLines - 1] = `${last.slice(0, Math.max(0, maxChars - 1)).replace(/[\s,.;:]+$/, "")}…`;
    }
  }
  return lines;
}

function tspans(lines: string[], x: number, y: number, lh: number, size: number, fill = "#ffffff"): string {
  return lines
    .map(
      (l, i) =>
        `<text x="${x}" y="${y + i * lh}" font-family="Open Sans" font-size="${size}" font-weight="700" fill="${fill}">${esc(l)}</text>`,
    )
    .join("\n  ");
}

function chip(x: number, y: number, label: string): string {
  const t = label.toUpperCase();
  const w = Math.max(120, t.length * 15 + 40);
  return `<rect x="${x}" y="${y}" width="${w}" height="46" rx="6" fill="${GOLD}"/>
  <text x="${x + 20}" y="${y + 32}" font-family="Open Sans" font-size="24" font-weight="700" letter-spacing="2" fill="${INK}">${esc(t)}</text>`;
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
  const lines = wrap(title.toUpperCase(), 58, COVER_W - pad * 2, 4);
  const titleY = photoH + 150;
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
  ${tspans(lines, pad, titleY + 40, 72, 58)}
  <text x="${pad}" y="${COVER_H - 66}" font-family="Open Sans" font-size="28" font-weight="700" letter-spacing="4" fill="${GOLD}">DELDEPORTE.COM</text>
  ${logoTag(COVER_W - 280 - pad, COVER_H - 110, 280, 84)}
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
      <stop offset="0" stop-color="#0d3320"/>
      <stop offset="1" stop-color="${INK}"/>
    </linearGradient>
  </defs>
  <rect width="${STORY_W}" height="${STORY_H}" fill="url(#bg)"/>

  <path d="M138 380 L138 250 M138 250 L104 288 M138 250 L172 288" stroke="${GOLD}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <text x="205" y="330" font-family="Open Sans" font-size="34" font-weight="700" letter-spacing="2" fill="#ffffff">TOCA EL PERFIL PARA VER LA PUBLICACIÓN</text>

  <rect x="${cardX}" y="${photoY}" width="${cardW}" height="${cardBottom - photoY}" rx="10" fill="#ffffff" fill-opacity="0.06"/>
  <svg x="${cardX}" y="${photoY}" width="${cardW}" height="${photoH}" viewBox="0 0 ${cardW} ${photoH}">
    <image href="${blur}" xlink:href="${blur}" x="0" y="0" width="${cardW}" height="${photoH}" preserveAspectRatio="xMidYMid slice" opacity="0.8"/>
    <image href="${photo}" xlink:href="${photo}" x="0" y="0" width="${cardW}" height="${photoH}" preserveAspectRatio="xMidYMid meet"/>
  </svg>
  <rect x="${cardX}" y="${photoY + photoH}" width="${cardW}" height="8" fill="${GREEN}"/>
  ${chip(cardX + pad, chipY, category)}
  ${tspans(lines, cardX + pad, titleY, 58, 46)}
  <text x="${cardX + pad}" y="${cardBottom - 34}" font-family="Open Sans" font-size="24" font-weight="700" letter-spacing="4" fill="#ffffff" opacity="0.85">DELDEPORTE</text>
  <text x="${cardX + cardW - pad}" y="${cardBottom - 34}" text-anchor="end" font-family="Open Sans" font-size="24" font-weight="700" fill="${GOLD}">deldeporte.com</text>

  <rect x="230" y="${cardBottom + 70}" width="620" height="96" rx="48" fill="${GOLD}"/>
  <text x="540" y="${cardBottom + 130}" text-anchor="middle" font-family="Open Sans" font-size="32" font-weight="700" letter-spacing="2" fill="${INK}">VER LA PUBLICACIÓN EN EL PERFIL</text>
  <text x="540" y="${cardBottom + 230}" text-anchor="middle" font-family="Open Sans" font-size="32" font-weight="700" fill="#ffffff">@deldeporte.oficial</text>
  ${logoTag(STORY_W - 260 - 60, STORY_H - 150, 260, 78)}
</svg>`;
}

/** Renderiza un SVG a PNG usando resvg-wasm. */
async function renderSvgToPng(svg: string, width: number, origin: string): Promise<Uint8Array> {
  await ensureWasm(origin);
  const font = await ensureFont(origin);
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    ...(font
      ? { font: { fontBuffers: [font], defaultFontFamily: "Open Sans", loadSystemFonts: false } }
      : {}),
  });
  return resvg.render().asPng();
}

export type CoverMeta = { title?: string; category?: string };

/** Devuelve el PNG 1080x1350 con titular y logo listo para subir a Instagram. */
export async function renderCoverPng(
  sourceUrl: string,
  origin: string,
  meta: CoverMeta = {},
): Promise<Uint8Array> {
  const [photo, blur] = await Promise.all([
    fetchAsDataUrl(sourceUrl, "contain", COVER_W, 800),
    fetchAsDataUrl(sourceUrl, "blur", COVER_W, 800).catch(() => ""),
  ]);
  const svg = coverSvg(photo, blur || photo, meta.title ?? "", meta.category ?? "deportes");
  return renderSvgToPng(svg, COVER_W, origin);
}

/** Devuelve el PNG 1080x1920 con titular y logo listo para subir a Historias. */
export async function renderStoryPng(
  sourceUrl: string,
  origin: string,
  meta: CoverMeta = {},
): Promise<Uint8Array> {
  const [photo, blur] = await Promise.all([
    fetchAsDataUrl(sourceUrl, "contain", 920, 560),
    fetchAsDataUrl(sourceUrl, "blur", 920, 560).catch(() => ""),
  ]);
  const svg = storySvg(photo, blur || photo, meta.title ?? "", meta.category ?? "deportes");
  return renderSvgToPng(svg, STORY_W, origin);
}

/**
 * URL pública absoluta de la portada 4:5 de una nota.
 * Instagram descarga la imagen desde aquí, así que siempre es el dominio público.
 */
export function coverUrlForSlug(slug: string, origin = "https://deldeporte.com"): string {
  return `${origin.replace(/\/$/, "")}/api/public/ig-cover/${encodeURIComponent(slug)}.png`;
}

/** URL pública absoluta de la historia 9:16 de una nota. */
export function storyUrlForSlug(slug: string, origin = "https://deldeporte.com"): string {
  return `${origin.replace(/\/$/, "")}/api/public/ig-story/${encodeURIComponent(slug)}.png`;
}
