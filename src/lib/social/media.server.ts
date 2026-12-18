import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { MediaRef } from "./core";

const BUCKETS = new Set(["social-media", "dispatch-media"]);

/** Enlace firmado de Storage, para que Instagram descargue el archivo. */
export async function signedUrl(m: MediaRef, seconds = 6 * 3600) {
  if (!BUCKETS.has(m.bucket)) throw Error("Bucket no permitido");
  const { data, error } = await supabaseAdmin.storage
    .from(m.bucket)
    .createSignedUrl(m.path, seconds);
  if (error || !data?.signedUrl) throw Error("No se pudo firmar el archivo");
  return data.signedUrl;
}

/** Tamaño real del objeto en Storage (necesario para la subida por fragmentos a TikTok). */
export async function objectSize(m: MediaRef) {
  const url = await signedUrl(m, 600);
  const res = await fetch(url, { headers: { Range: "bytes=0-0" } });
  await res.body?.cancel();
  const total = Number(res.headers.get("content-range")?.split("/")[1]);
  if (res.status !== 206 || !Number.isSafeInteger(total) || total < 1)
    throw Error("No se pudo leer el archivo");
  return total;
}

/** Lee un rango de bytes del objeto (para enviar un fragmento a TikTok). */
export async function readRange(url: string, start: number, end: number) {
  const res = await fetch(url, {
    headers: { Range: `bytes=${start}-${end}`, "accept-encoding": "identity" },
  });
  if (res.status !== 206) {
    await res.body?.cancel();
    throw Error("Storage no devolvió el fragmento pedido");
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length !== end - start + 1) throw Error("Fragmento incompleto");
  return bytes;
}

// ── Enlaces del propio dominio para TikTok ──────────────────────────────────
// TikTok solo descarga fotos (PULL_FROM_URL) desde un dominio verificado en su
// consola, así que se sirven a través de /api/public/social-file/<token>. El
// token va firmado con HMAC y caduca; no da acceso a nada más.

const enc = new TextEncoder();
const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const fromB64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function hmacKey() {
  const secret = process.env.SOCIAL_MEDIA_SIGNING_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw Error("Falta la clave de firma");
  // Se deriva una clave propia para no reutilizar directamente la de servicio.
  const base = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const derived = new Uint8Array(
    await crypto.subtle.sign("HMAC", base, enc.encode("deldeporte/social-file/v1")),
  );
  return crypto.subtle.importKey("raw", derived, { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

export async function fileToken(m: MediaRef, seconds = 6 * 3600, now = Date.now()) {
  if (!BUCKETS.has(m.bucket)) throw Error("Bucket no permitido");
  const payload = enc.encode(
    JSON.stringify({ b: m.bucket, p: m.path, e: Math.floor(now / 1000) + seconds }),
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(), payload));
  return b64url(payload) + "." + b64url(sig);
}

export async function readFileToken(token: string, now = Date.now()): Promise<MediaRef | null> {
  const [p, s] = token.split(".");
  if (!p || !s || token.length > 1200) return null;
  try {
    const payload = fromB64url(p);
    const ok = await crypto.subtle.verify("HMAC", await hmacKey(), fromB64url(s), payload);
    if (!ok) return null;
    const data = JSON.parse(new TextDecoder().decode(payload));
    if (!BUCKETS.has(data.b) || typeof data.p !== "string" || !(data.e * 1000 > now)) return null;
    return { bucket: data.b, path: data.p, type: /\.(mp4|mov)$/i.test(data.p) ? "video" : "image" };
  } catch {
    return null;
  }
}

export function siteOrigin() {
  const configured = process.env.SITE_URL || process.env.PUBLIC_SITE_URL;
  return (configured || "https://deldeporte.com").replace(/\/$/, "");
}

export async function publicFileUrl(m: MediaRef) {
  const ext = m.path.match(/\.(jpe?g|webp|mp4|mov)$/i)?.[0] ?? "";
  return `${siteOrigin()}/api/public/social-file/${await fileToken(m)}${ext ? "?f=x" + ext : ""}`;
}
