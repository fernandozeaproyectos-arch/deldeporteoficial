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
      await initWasm(await res.arrayBuffer());
    })().catch((e: unknown) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}


async function fetchAsDataUrl(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "user-agent": "Mozilla/5.0 DelDeporte/1.0" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`portada: fuente ${res.status}`);
  const ct = res.headers.get("content-type") ?? "image/jpeg";
  const b64 = Buffer.from(await res.arrayBuffer()).toString("base64");
  return `data:${ct};base64,${b64}`;
}

/** Marco 4:5 con la foto a sangre, degradado inferior y logo abajo a la derecha. */
function coverSvg(photoDataUrl: string): string {
  const logoW = 300;
  const logoH = 90;
  const margin = 48;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${COVER_W}" height="${COVER_H}" viewBox="0 0 ${COVER_W} ${COVER_H}">
  <defs>
    <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.55" stop-color="#04140b" stop-opacity="0"/>
      <stop offset="1" stop-color="#04140b" stop-opacity="0.78"/>
    </linearGradient>
  </defs>
  <rect width="${COVER_W}" height="${COVER_H}" fill="#04140b"/>
  <image href="${photoDataUrl}" xlink:href="${photoDataUrl}" x="0" y="0" width="${COVER_W}" height="${COVER_H}" preserveAspectRatio="xMidYMid slice"/>
  <rect width="${COVER_W}" height="${COVER_H}" fill="url(#shade)"/>
  <image href="data:image/png;base64,${LOGO_WHITE_B64}" xlink:href="data:image/png;base64,${LOGO_WHITE_B64}" x="${COVER_W - logoW - margin}" y="${COVER_H - logoH - margin}" width="${logoW}" height="${logoH}" preserveAspectRatio="xMaxYMax meet"/>
</svg>`;
}

/** Devuelve el PNG 1080x1350 con logo listo para subir a Instagram. */
export async function renderCoverPng(sourceUrl: string, origin: string): Promise<Uint8Array> {
  await ensureWasm(origin);

  const photo = await fetchAsDataUrl(sourceUrl);
  const resvg = new Resvg(coverSvg(photo), {
    fitTo: { mode: "width", value: COVER_W },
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
