// Inspect ISO BMFF before storage. Accept self-contained AVC QuickTime/MP4 only.
export function checkMovie(b: Buffer, maxSeconds: number) {
  function boxes(from: number, end: number) {
    const result: { type: string; start: number; end: number }[] = [];
    for (let pos = from; pos < end; ) {
      if (pos + 8 > end || result.length >= 4096) throw Error("Contenedor inválido");
      let size = b.readUInt32BE(pos),
        skip = 8;
      if (size === 1) {
        size = Number(b.readBigUInt64BE(pos + 8));
        skip = 16;
      }
      if (size === 0) size = end - pos;
      if (size < skip || pos + size > end) throw Error("Archivo incompleto");
      result.push({
        type: b.toString("latin1", pos + 4, pos + 8),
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
    if (found.length !== 1) throw Error("Se necesita vídeo MP4 o MOV H.264");
    return found[0];
  };
  const root = boxes(0, b.length),
    ft = one(root, "ftyp");
  if (root[0] !== ft || !root.some((x) => x.type === "mdat" && x.end - x.start > 8))
    throw Error("Falta vídeo");
  const tracks = children(one(root, "moov"));
  function duration(h: Box) {
    const v = b[h.start],
      at = h.start + (v === 1 ? 20 : 12);
    if (v > 1 || at + (v ? 12 : 8) > h.end) throw Error("Cabecera inválida");
    const seconds =
      (v ? Number(b.readBigUInt64BE(at + 4)) : b.readUInt32BE(at + 4)) / b.readUInt32BE(at);
    if (!(seconds > 0 && seconds <= maxSeconds)) throw Error("Duración no admitida");
  }
  duration(one(tracks, "mvhd"));
  let videos = 0;
  for (const track of tracks.filter((x) => x.type === "trak")) {
    const media = children(one(children(track), "mdia"));
    duration(one(media, "mdhd"));
    const info = children(one(media, "minf"));
    const table = one(children(one(info, "stbl")), "stsd");
    const refs = one(children(one(info, "dinf")), "dref");
    const urls = boxes(refs.start + 8, refs.end);
    if (
      urls.length !== 1 ||
      urls[0].type !== "url " ||
      urls[0].end - urls[0].start !== 4 ||
      b.readUInt32BE(urls[0].start) !== 1
    )
      throw Error("Medio externo");
    const samples = boxes(table.start + 8, table.end);
    const handler = one(media, "hdlr").start + 8;
    if (b.toString("latin1", handler, handler + 4) === "vide") {
      if (samples.length !== 1 || samples[0].type !== "avc1")
        throw Error("Convierte el vídeo a MP4 H.264");
      videos++;
    }
  }
  if (videos !== 1) throw Error("Pista inválida");
  return b.toString("latin1", ft.start, ft.start + 4) === "qt  " ? "video/quicktime" : "video/mp4";
}
