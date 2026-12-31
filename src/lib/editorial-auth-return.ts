// OAuth return destinations are internal URLs. Never pass untrusted input to location.replace.
const BASE = "https://deldeporte.invalid";
export const EDITORIAL_CONSENT_PATH = "/.lovable/oauth/consent";

export function safeAuthReturn(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") ||
    /[\\\u0000-\u0020\u007f]/.test(value)) return "/";
  try {
    const parsed = new URL(value, BASE);
    if (parsed.origin !== BASE || parsed.pathname.startsWith("//") || parsed.pathname === "/auth") return "/";
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return "/";
  }
}

export function isEditorialConsentReturn(value: unknown): boolean {
  const url = new URL(safeAuthReturn(value), BASE);
  const ids = url.searchParams.getAll("authorization_id");
  return url.pathname === EDITORIAL_CONSENT_PATH && ids.length === 1 &&
    ids[0].length > 0 && ids[0].length <= 256;
}

export function isEditorialAuthReturn(value: unknown): boolean {
  const path = new URL(safeAuthReturn(value), BASE).pathname;
  return isEditorialConsentReturn(value) || path === "/admin" || path.startsWith("/admin/");
}

export function editorialEmailReturn(origin: string, destination: string): string {
  if (!isEditorialAuthReturn(destination)) throw new Error("Solicitud editorial no válida");
  const url = new URL("/auth", origin);
  url.searchParams.set("redirect", safeAuthReturn(destination));
  return url.href;
}
