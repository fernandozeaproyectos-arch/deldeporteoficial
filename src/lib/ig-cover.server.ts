// ─────────────────────────────────────────────────────────────────────────────
// Portadas de Instagram DelDeporte.
// Toda imagen que sale a Instagram se normaliza a 4:5 (1080x1350) y lleva
// SIEMPRE el logo de la web estampado en la esquina inferior derecha.
// El render es local (SVG → PNG con resvg-wasm): no usa IA ni consume créditos.
// ─────────────────────────────────────────────────────────────────────────────

import { Buffer } from "node:buffer";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { LOGO_WHITE_B64 } from "./ig-logo";

export const COVER_W = 1080;
export const COVER_H = 1350; // 4:5

let ready: Promise<void> | null = null;
function ensureWasm(origin: string): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const res = await fetch(new URL("/resvg.wasm", origin).toString());
      if (!res.ok) throw new Error(`resvg.wasm ${res.status}`);
      try {
        await initWasm(await res.arrayBuffer());
      } catch (e) {
        // En dev el módulo se recarga pero el wasm sigue inicializado.
        if (!/already initialized/i.test(String(e))) throw e;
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
async function fetchAsDataUrl(url: string, mode: "contain" | "blur"): Promise<string> {
  const base = `https://wsrv.nl/?url=${encodeURIComponent(url.replace(/^https?:\/\//, ""))}&output=jpg&q=88`;
  const proxied =
    mode === "contain"
      ? `${base}&w=${COVER_W}&h=${COVER_H}&fit=inside&we`
      : `${base}&w=${COVER_W}&h=${COVER_H}&fit=cover&a=attention&blur=45`;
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

const CTA = "Ver noticia completa en el perfil / deldeporte.com";

/**
 * Marco 4:5: fondo desenfocado + foto COMPLETA (sin recorte ni zoom),
 * franja inferior con el llamado a la acción y logo abajo a la derecha.
 */
function coverSvg(photoDataUrl: string, blurDataUrl: string): string {
  const logoW = 300;
  const logoH = 90;
  const margin = 48;
  const barH = 260;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${COVER_W}" height="${COVER_H}" viewBox="0 0 ${COVER_W} ${COVER_H}">
  <defs>
    <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.6" stop-color="#04140b" stop-opacity="0"/>
      <stop offset="1" stop-color="#04140b" stop-opacity="0.92"/>
    </linearGradient>
  </defs>
  <rect width="${COVER_W}" height="${COVER_H}" fill="#04140b"/>
  <image href="${blurDataUrl}" xlink:href="${blurDataUrl}" x="0" y="0" width="${COVER_W}" height="${COVER_H}" preserveAspectRatio="xMidYMid slice" opacity="0.75"/>
  <image href="${photoDataUrl}" xlink:href="${photoDataUrl}" x="0" y="0" width="${COVER_W}" height="${COVER_H}" preserveAspectRatio="xMidYMid meet"/>
  <rect y="${COVER_H - barH}" width="${COVER_W}" height="${barH}" fill="url(#shade)"/>
  <text x="${margin}" y="${COVER_H - margin - logoH - 34}" font-family="Open Sans" font-size="36" font-weight="700" fill="#ffffff">${CTA}</text>
  <image href="data:image/png;base64,${LOGO_WHITE_B64}" xlink:href="data:image/png;base64,${LOGO_WHITE_B64}" x="${COVER_W - logoW - margin}" y="${COVER_H - logoH - margin}" width="${logoW}" height="${logoH}" preserveAspectRatio="xMaxYMax meet"/>
</svg>`;
}

/** Devuelve el PNG 1080x1350 con logo listo para subir a Instagram. */
export async function renderCoverPng(sourceUrl: string, origin: string): Promise<Uint8Array> {
  await ensureWasm(origin);

  const [photo, blur, font] = await Promise.all([
    fetchAsDataUrl(sourceUrl, "contain"),
    fetchAsDataUrl(sourceUrl, "blur").catch(() => ""),
    ensureFont(origin),
  ]);
  const resvg = new Resvg(coverSvg(photo, blur || photo), {
    fitTo: { mode: "width", value: COVER_W },
    ...(font
      ? { font: { fontBuffers: [font], defaultFontFamily: "Open Sans", loadSystemFonts: false } }
      : {}),
  });
  return resvg.render().asPng();
}


/**
 * URL pública absoluta de la portada 4:5 de una nota.
 * Instagram descarga la imagen desde aquí, así que siempre es el dominio público.
 */
export function coverUrlForSlug(slug: string, origin = "https://deldeporte.com"): string {
  return `${origin.replace(/\/$/, "")}/api/public/ig-cover/${encodeURIComponent(slug)}.png`;
}
