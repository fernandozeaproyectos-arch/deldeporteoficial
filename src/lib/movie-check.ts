// Shared bounded ISO BMFF validation. The server always checks the stored object independently.
export class MovieError extends Error {}
const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const four = (b: Uint8Array, offset: number) =>
  String.fromCharCode(...b.subarray(offset, offset + 4));
function join(parts: Uint8Array[]) {
  const result = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    result.set(p, at);
    at += p.length;
  }
  return result;
}
export function checkMovie(b: Uint8Array, maxSeconds: number, codec?: (name: string) => void) {
  const data = view(b);
  function boxes(from: number, end: number) {
    const result: { type: string; start: number; end: number }[] = [];
    for (let pos = from; pos < end; ) {
      if (pos + 8 > end || result.length >= 4096) throw new MovieError("Contenedor inválido");
      let size = data.getUint32(pos),
        skip = 8;
      if (size === 1) {
        if (pos + 16 > end) throw new MovieError("Cabecera incompleta.");
        size = Number(data.getBigUint64(pos + 8));
        skip = 16;
      }
      if (size === 0) size = end - pos;
      if (size < skip || pos + size > end) throw new MovieError("Archivo incompleto");
      result.push({
        type: four(b, pos + 4),
        start: pos + skip,
        end: pos + size,
      });
      pos += size;
    }
    return result;
  }
  type Box = ReturnType<typeof boxes>[number];
  const children = (p: Box) => boxes(p.start, p.end);
  const one = (list: Box[], name: string) => {
    const found = list.filter((x) => x.type === name);
    if (found.length !== 1)
      throw new MovieError("Se necesita un MP4 o MOV completo. Exporta una copia en MP4 H.264.");
    return found[0];
  };
  const root = boxes(0, b.length),
    ft = one(root, "ftyp");
  if (root[0] !== ft || !root.some((x) => x.type === "mdat" && x.end - x.start > 8))
    throw new MovieError("Falta vídeo");
  const tracks = children(one(root, "moov"));
  function duration(h: Box, auxiliary = false) {
    const v = b[h.start],
      at = h.start + (v === 1 ? 20 : 12);
    if (v > 1 || at + (v ? 12 : 8) > h.end) throw new MovieError("Cabecera inválida");
    const seconds =
      (v ? Number(data.getBigUint64(at + 4)) : data.getUint32(at + 4)) / data.getUint32(at);
    if (seconds === 0 && auxiliary) return;
    if (!(seconds > 0 && seconds <= maxSeconds))
      throw new MovieError(
        seconds > maxSeconds && Number.isFinite(seconds)
          ? "El video supera el límite de " + maxSeconds + " segundos."
          : "La duración es inválida. Exporta una copia en MP4 H.264.",
      );
  }
  duration(one(tracks, "mvhd"));
  let videos = 0;
  for (const track of tracks.filter((x) => x.type === "trak")) {
    const media = children(one(children(track), "mdia"));
    const hdr = one(media, "hdlr");
    if (hdr.end - hdr.start < 12) throw new MovieError("Cabecera de pista inválida");
    const handler = four(b, hdr.start + 8);
    const timing = one(media, "mdhd");
    // Mobile cameras may write zero-length metadata/timecode tracks.
    duration(timing, ["meta", "tmcd", "mdta"].includes(handler));

    const info = children(one(media, "minf"));
    const table = one(children(one(info, "stbl")), "stsd");
    const refs = one(children(one(info, "dinf")), "dref");
    if (
      refs.start + 8 > refs.end ||
      table.start + 8 > table.end ||
      data.getUint32(refs.start + 4) !== 1
    )
      throw new MovieError("Referencias de pista inválidas");
    const urls = boxes(refs.start + 8, refs.end);
    if (
      urls.length !== 1 ||
      !["url ", "alis"].includes(urls[0].type) ||
      urls[0].end - urls[0].start !== 4 ||
      data.getUint32(urls[0].start) !== 1
    )
      throw new MovieError("Medio externo");
    const samples = boxes(table.start + 8, table.end);
    if (handler === "vide") {
      if (!samples.length || samples.length !== data.getUint32(table.start + 4))
        throw new MovieError("Pista de video incompleta.");
      for (const sample of samples) {
        const hevc = ["hvc1", "hev1"].includes(sample.type);
        if (!hevc && !["avc1", "avc3"].includes(sample.type))
          throw new MovieError("Códec de video incompatible. Exporta en MP4 H.264 y audio AAC.");
        if (sample.end - sample.start < 78 || data.getUint16(sample.start + 6) !== 1)
          throw new MovieError("Referencia de video inválida.");
        const config = one(boxes(sample.start + 78, sample.end), hevc ? "hvcC" : "avcC");
        if (config.end - config.start < (hevc ? 23 : 7) || b[config.start] !== 1)
          throw new MovieError("Configuración de video incompleta.");
        codec?.(sample.type);
      }
      videos++;
    }
  }
  if (videos !== 1) throw new MovieError("Pista inválida");
  return four(b, ft.start) === "qt  " ? "video/quicktime" : "video/mp4";
}

// Read only box headers and bounded metadata. Skip media payload even for trailing moov.
export async function inspectMovie(
  size: number,
  seconds: number,
  read: (start: number, endExclusive: number) => Promise<Uint8Array>,
  sequential = false,
  codec?: (name: string) => void,
) {
  const bad = () => {
    throw new MovieError("Archivo incompleto o no compatible. Exporta una copia en MP4 H.264.");
  };
  let media = false,
    pos = 0;
  const parts: Uint8Array[] = [];
  let budget = 12 * 1024 * 1024;
  for (let i = 0; pos < size; i++) {
    if (i >= 64 || pos + 8 > size) bad();
    let head = await read(pos, Math.min(size, pos + (sequential ? 8 : 65536)));
    const n = view(head).getUint32(0),
      type = four(head, 4);
    if (n === 1 && head.length < 16) {
      if (pos + 16 > size) bad();
      head = join([head, await read(pos + 8, pos + 16)]);
    }
    const len = n === 1 ? Number(view(head).getBigUint64(8)) : n || size - pos;
    const skip = n === 1 ? 16 : 8;
    if (type === "moof")
      throw new MovieError("MP4 fragmentado. Exporta un MP4 estándar antes de subirlo.");
    if (!pos && type !== "ftyp")
      throw new MovieError("Se necesita un MP4 o MOV completo. Exporta una copia en MP4 H.264.");
    if (len < skip || pos + len > size) bad();
    if (type === "moov" || type === "ftyp") {
      if ((budget -= len) < 0)
        throw new MovieError("El índice supera 12 MiB. Exporta una copia optimizada.");
      if (len <= skip || !n) bad();
      parts.push(
        len <= head.length
          ? head.subarray(0, len)
          : join([head, await read(pos + head.length, pos + len)]),
      );
    }
    if (type === "mdat" && len - skip > 8) media = true;
    pos += len;
  }
  if (!media) bad();
  return checkMovie(
    join([...parts, new Uint8Array([0, 0, 0, 17, 109, 100, 97, 116, 0, 0, 0, 0, 0, 0, 0, 0, 0])]),
    seconds,
    codec,
  );
}

export async function inspectLocalMovie(file: Blob, seconds: number) {
  let hevc = false;
  await inspectMovie(
    file.size,
    seconds,
    async (a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer()),
    true,
    (name) => {
      if (name === "hvc1" || name === "hev1") hevc = true;
    },
  );
  return hevc;
}
