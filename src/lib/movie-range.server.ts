import { checkMovie } from "./dispatch-check.server";

// Read only box headers and bounded metadata. Skip media payload even for trailing moov.
export async function inspectMovie(
  size: number,
  seconds: number,
  read: (start: number, endExclusive: number) => Promise<Buffer>,
) {
  const bad = () => {
    throw Error("Contenedor inválido");
  };
  let media = false,
    pos = 0;
  const parts: Buffer[] = [];
  let budget = 12 * 1024 * 1024;
  for (let i = 0; pos < size; i++) {
    if (i >= 64 || pos + 8 > size) bad();
    const head = await read(pos, Math.min(size, pos + 65536));
    const n = head.readUInt32BE(0),
      type = head.toString("ascii", 4, 8);
    const len = n === 1 ? Number(head.readBigUInt64BE(8)) : n || size - pos;
    const skip = n === 1 ? 16 : 8;
    if (len < skip || pos + len > size || (!pos && type !== "ftyp") || type === "moof") bad();
    if (type === "moov" || type === "ftyp") {
      if ((budget -= len) < 0 || len <= skip || !n) bad();
      parts.push(len <= head.length ? head.subarray(0, len) : await read(pos, pos + len));
    }
    if (type === "mdat" && len - skip > 8) media = true;
    pos += len;
  }
  if (!media) bad();
  return checkMovie(
    Buffer.concat([...parts, Buffer.from("000000116d646174000000000000000000", "hex")]),
    seconds,
  );
}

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
      const mime = checkMovie(Buffer.from(await data.arrayBuffer()), seconds);
      if (mime !== meta.mimetype) throw Error("Formato incompatible");
      return mime;
    }
  }
  const signal = AbortSignal.timeout(20000);
  let signed: string | undefined;
  const mime = await inspectMovie(size, seconds, async (a, b) => {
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
  if (mime !== meta.mimetype) throw Error("Formato incompatible");
  return mime;
}
