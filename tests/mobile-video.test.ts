import { test, expect } from "bun:test";
import { inspectLocalMovie, checkMovie } from "../src/lib/movie-check";
import { inspectStream } from "../src/lib/movie-range.server";

function box(name: string, ...parts: Buffer[]) {
  const h = Buffer.alloc(8);
  h.write(name, 4);
  const b = Buffer.concat([h, ...parts]);
  b.writeUInt32BE(b.length);
  return b;
}
function clip(codec: string, duration = 13, self = true) {
  const time = Buffer.alloc(20);
  time.writeUInt32BE(1000, 12);
  time.writeUInt32BE(duration * 1000, 16);
  const hd = Buffer.alloc(12);
  hd.write("vide", 8);
  const count = Buffer.alloc(8);
  count.writeUInt32BE(1, 4);
  const sample = Buffer.alloc(78);
  sample.writeUInt16BE(1, 6);
  const config = Buffer.alloc(23);
  config[0] = 1;
  const track = box(
    "stsd",
    count,
    box(codec, sample, box(codec.startsWith("avc") ? "avcC" : "hvcC", config)),
  );
  const refs = box("dinf", box("dref", count, box("url ", Buffer.from([0, 0, 0, self ? 1 : 0]))));
  return Buffer.concat([
    box("ftyp", Buffer.from("isom0000")),
    box("mdat", Buffer.alloc(100)),
    box(
      "moov",
      box("mvhd", time),
      box(
        "trak",
        box("mdia", box("mdhd", time), box("hdlr", hd), box("minf", refs, box("stbl", track))),
      ),
    ),
  ]);
}
for (const codec of ["avc1", "avc3", "hvc1", "hev1"]) {
  test("13 s con índice al final, comprobación local y privada " + codec, async () => {
    const data = clip(codec);
    const file = new Blob([data]);
    expect(await inspectLocalMovie(file, 3600)).toBe(codec.startsWith("h"));
    expect(await inspectStream(file.stream(), file.size, 3600)).toBe("video/mp4");
  });
}
test("los formatos móviles no eluden límites, referencias ni integridad", () => {
  expect(() => checkMovie(clip("hvc1", 3601), 3600)).toThrow("límite");
  expect(() => checkMovie(clip("avc3", 13, false), 3600)).toThrow("externo");
  expect(() => checkMovie(clip("xxxx"), 3600)).toThrow("Códec");
  expect(() => checkMovie(clip("hev1").subarray(0, -3), 3600)).toThrow();
});
