// Supabase Storage requires 6 MiB parts. Persist offsets at Storage, never the signature.
export const part = 6 * 1024 * 1024;
type Grant = { endpoint: string; path: string; signature: string };
type State = { id: string; url?: string; complete?: boolean };

// Reuse only the same immutable Blob, never a name, size or partial hash.
const pending = new WeakMap<Blob, Promise<string>>();
export function fingerprint(file: Blob) {
  const existing = pending.get(file);
  if (existing) return existing;
  const result = computeFingerprint(file).catch((error) => {
    pending.delete(file);
    throw error;
  });
  pending.set(file, result);
  return result;
}
async function computeFingerprint(file: Blob) {
  const digests = new Uint8Array(Math.ceil(file.size / part) * 32);
  for (let p = 0; p < file.size; p += part) {
    const bytes = await file.slice(p, p + part).arrayBuffer();
    digests.set(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (32 * p) / part);
  }
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", digests)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}

export async function transfer(
  file: Blob,
  state: State,
  grant: () => Promise<Grant>,
  save: () => void,
  progress: (n: number) => void,
  target: { bucket: string; type?: string } = { bucket: "dispatch-media" },
) {
  let auth = await grant();
  const mime =
    target.type ?? ((await file.slice(8, 12).text()) === "qt  " ? "video/quicktime" : "video/mp4");
  const metadata = Object.entries({
    bucketName: target.bucket,
    objectName: auth.path,
    contentType: mime,
    cacheControl: "0",
  })
    .map(([k, v]) => k + " " + btoa(v))
    .join(",");
  const safe = (url: string) => {
    const target = new URL(url, auth.endpoint),
      base = new URL(auth.endpoint);
    if (
      target.origin !== base.origin ||
      !target.pathname.startsWith(base.pathname + "/") ||
      target.search ||
      target.hash ||
      target.username ||
      target.password
    )
      throw Error("Destino de carga inválido");
    return target.href;
  };
  let offset = 0,
    retries = 0,
    check = !!state.url;
  while (offset < file.size) {
    const method = !state.url ? "POST" : check ? "HEAD" : "PATCH";
    const headers: Record<string, string> = {
      "Tus-Resumable": "1.0.0",
      "x-signature": auth.signature,
    };
    if (method === "POST") {
      headers["Upload-Length"] = String(file.size);
      headers["Upload-Metadata"] = metadata;
    } else if (method === "PATCH") {
      headers["Content-Type"] = "application/offset+octet-stream";
      headers["Upload-Offset"] = String(offset);
    }
    const url = state.url ? safe(state.url) : auth.endpoint;
    const res = await fetch(url, {
      method,
      headers,
      body: method === "PATCH" ? file.slice(offset, offset + part) : undefined,
      redirect: "error",
      credentials: "omit",
      signal: AbortSignal.timeout(300000),
    }).catch(() => null);
    if (!res?.ok) {
      if (res?.status === 413) throw Error("Storage rechazó el tamaño del archivo.");
      if (++retries > 4)
        throw Error("Carga interrumpida. Reintenta con el mismo vídeo para reanudar.");
      if (res?.status === 401 || res?.status === 403) auth = await grant();
      if (state.url && (res?.status === 410 || res?.status === 404)) {
        delete state.url;
        save();
        offset = 0;
      }
      check = !!state.url;
      await new Promise((r) => setTimeout(r, 500 * 2 ** retries));
      continue;
    }
    if (method === "POST") {
      const loc = res.headers.get("location");
      if (!loc) throw Error("Storage no devolvió la dirección de carga.");
      state.url = safe(loc);
      save();
      check = true;
      continue;
    }
    const value = res.headers.get("upload-offset");
    const next = Number(value);
    if (
      !value ||
      !Number.isSafeInteger(next) ||
      next < 0 ||
      next > file.size ||
      (method === "PATCH" && next !== Math.min(file.size, offset + part))
    )
      throw Error("Posición de carga inválida.");
    if (method === "PATCH") retries = 0;
    offset = next;
    check = false;
    progress(Math.floor((offset * 99) / file.size));
  }
  state.complete = true;
  save();
}
