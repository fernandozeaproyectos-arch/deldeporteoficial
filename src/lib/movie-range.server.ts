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

export async function readRange(
  url: string,
  start: number,
  end: number,
  size: number,
  signal: AbortSignal,
) {
  const res = await fetch(url, {
    headers: { Range: `bytes=${start}-${end - 1}` },
    signal,
    redirect: "error",
  });
  if (
    res.status !== 206 ||
    res.headers.get("content-range") !== `bytes ${start}-${end - 1}/${size}` ||
    Number(res.headers.get("content-length")) !== end - start
  ) {
    await res.body?.cancel();
    throw Error("Storage no ofrece lectura parcial");
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length !== end - start) throw Error("Lectura parcial incompleta");
  return buf;
}
