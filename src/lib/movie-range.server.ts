import { inspectMovie, MovieError } from "./movie-check";
export { inspectMovie };

export class StorageReadError extends Error {}

export async function readRange(
  url: string,
  start: number,
  end: number,
  size: number,
  signal: AbortSignal,
  headers: Record<string, string> = {},
) {
  const res = await fetch(url, {
    headers: { ...headers, "Accept-Encoding": "identity", Range: `bytes=${start}-${end - 1}` },
    signal,
    redirect: "error",
  });
  if (
    res.status !== 206 ||
    res.headers.get("content-range") !== `bytes ${start}-${end - 1}/${size}` ||
    (res.headers.has("content-length") &&
      Number(res.headers.get("content-length")) !== end - start) ||
    !res.body
  ) {
    await res.body?.cancel();
    throw new StorageReadError("Storage no ofrece lectura parcial");
  }
  // A proxy can strip Content-Length. Never buffer more than the requested range.
  const reader = res.body.getReader();
  const buf = Buffer.alloc(end - start);
  let offset = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (offset + value.length > buf.length) {
      await reader.cancel();
      throw new StorageReadError("Respuesta demasiado grande");
    }
    buf.set(value, offset);
    offset += value.length;
  }
  if (offset !== buf.length) throw new StorageReadError("Lectura parcial incompleta");
  return buf;
}

// Forward-only fallback for gateways that ignore Range. Keep just the current
// network chunk plus the bounded ftyp/moov data. Cancel before the final mdat.
export async function inspectStream(
  stream: ReadableStream<Uint8Array>,
  size: number,
  seconds: number,
) {
  const reader = stream.getReader();
  let cursor = 0,
    index = 0,
    chunk: Uint8Array = new Uint8Array(0);
  try {
    return await inspectMovie(
      size,
      seconds,
      async (start, end) => {
        if (start < cursor || end > size) throw new StorageReadError("offset");
        const out = Buffer.alloc(end - start);
        while (cursor < end) {
          if (index === chunk.length) {
            const next = await reader.read().catch(() => {
              throw new StorageReadError("interrupted");
            });
            if (next.done) throw new StorageReadError("truncated");
            chunk = next.value;
            if (cursor + chunk.length > size) throw new StorageReadError("oversize");
            index = 0;
          }
          const stop = Math.min(end, cursor + chunk.length - index);
          const copy = Math.max(start, cursor);
          if (stop > copy)
            out.set(chunk.subarray(index + copy - cursor, index + stop - cursor), copy - start);
          index += stop - cursor;
          cursor = stop;
        }
        return out;
      },
      true,
    );
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

// Paths always come from the authenticated user and validated file UUID.
export async function confirmMovie(
  bucket: any,
  owner: string,
  id: string,
  size: number,
  seconds: number,
) {
  const path = owner + "/" + id;
  // TUS objects can lack an owner_id in Storage. Match only the exact server-scoped path.
  const list = await bucket.list(owner, { search: id, limit: 2 });
  let meta = list.data?.find((x: { name: string }) => x.name === id)?.metadata;
  if (!meta?.size || !meta?.mimetype) {
    const { data } = await bucket.info(path);
    meta = {
      size: data?.size ?? data?.metadata?.size,
      mimetype: data?.contentType ?? data?.metadata?.mimetype,
    };
  }
  if (!meta.size || !meta.mimetype) throw new StorageReadError("metadata");
  if (Number(meta.size) !== size) throw new RangeError("size");
  // Small clips: use Storage's native private download. Some gateways strip
  // Range or Content-Range. Only enter after checking owner path and stored size.
  if (size <= 18 * 1024 * 1024 && typeof bucket.download === "function") {
    let data: Blob | null = null;
    try {
      const result = await bucket.download(path, {}, { signal: AbortSignal.timeout(15000) });
      if (!result.error) data = result.data;
    } catch {
      // Fall back to bounded range reads if the native download is unavailable.
    }
    if (data) {
      if (data.size !== size) throw new StorageReadError("truncated");
      const mime = await inspectMovie(
        size,
        seconds,
        async (a, b) => new Uint8Array(await data!.slice(a, b).arrayBuffer()),
        true,
      );
      if (mime !== meta.mimetype)
        throw new MovieError(
          "El tipo del archivo no coincide con el video. Exporta una copia MP4 H.264.",
        );
      return mime;
    }
  }
  async function ranged() {
    const signal = AbortSignal.timeout(12000);
    let signed: string | undefined;
    return inspectMovie(size, seconds, async (a, b) => {
      if (!signed) {
        const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
        const base = process.env.SUPABASE_URL;
        if (key && base) {
          try {
            return await readRange(
              base.replace(/\/$/, "") + "/storage/v1/object/dispatch-media/" + path,
              a,
              b,
              size,
              signal,
              { apikey: key, Authorization: "Bearer " + key },
            );
          } catch {
            if (signal.aborted) throw new StorageReadError("timeout");
          }
        }
        const result = await bucket.createSignedUrl(path, 120);
        if (!result.data?.signedUrl) throw new StorageReadError("signature");
        signed = result.data.signedUrl as string;
      }
      return readRange(signed, a, b, size, signal);
    });
  }
  async function streamed() {
    const request = bucket.download(path, {}, { signal: AbortSignal.timeout(45000) });
    const { data, error } = await request.asStream();
    if (error || !data) throw new StorageReadError("stream");
    return inspectStream(data, size, seconds);
  }
  // Prefer the SDK for medium clips. On long recordings, try direct seeks first.
  const nativeFirst =
    size > 18 * 1024 * 1024 && size <= 64 * 1024 * 1024 && typeof bucket.download === "function";
  let mime: string;
  try {
    mime = await (nativeFirst ? streamed() : ranged());
  } catch (e) {
    if (!(e instanceof StorageReadError || e instanceof TypeError || e instanceof DOMException))
      throw e;
    if (typeof bucket.download !== "function") throw e;
    mime = await (nativeFirst ? ranged() : streamed());
  }
  if (mime !== meta.mimetype)
    throw new MovieError(
      "El tipo del archivo no coincide con el video. Exporta una copia MP4 H.264.",
    );
  return mime;
}
