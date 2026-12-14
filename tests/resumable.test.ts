import { expect, test } from "bun:test";
import { transfer, part, fingerprint } from "../src/lib/resumable";
import { inspectMovie, readRange } from "../src/lib/movie-range.server";
const endpoint = "https://storage.invalid/storage/v1/upload/resumable/sign";
const grant = async () => ({ endpoint, signature: "ephemeral", path: "account/movie" });
test("reanuda desde HEAD después de perder la respuesta de un bloque", async () => {
  const old = globalThis.fetch;
  const file = new Blob([new Uint8Array(part * 2 + 100)]);
  let offset = part,
    failed = false;
  const offsets: number[] = [];
  try {
    globalThis.fetch = (async (url, req: any) => {
      expect(req.headers["x-signature"]).toBe("ephemeral");
      if (req.method === "PATCH") {
        offsets.push(Number(req.headers["Upload-Offset"]));
        offset += req.body.size;
        if (!failed) {
          failed = true;
          throw Error("offline");
        }
      }
      return new Response(null, { headers: { "Upload-Offset": String(offset) } });
    }) as typeof fetch;
    const state = { id: "a", url: endpoint + "/session", complete: false };
    await transfer(
      file,
      state,
      grant,
      () => {},
      () => {},
    );
    expect(offsets).toEqual([part, part * 2]);
    expect(state.complete).toBe(true);
    expect(JSON.stringify(state)).not.toContain("ephemeral");
  } finally {
    globalThis.fetch = old;
  }
});
test("no reenvía credenciales a una URL de reanudación externa", async () => {
  await expect(
    transfer(
      new Blob(["file"]),
      { id: "a", url: "https://other.invalid/private" },
      grant,
      () => {},
      () => {},
    ),
  ).rejects.toThrow("Destino");
});
test("distingue archivos del mismo tamaño", async () => {
  expect(await fingerprint(new Blob(["123"]))).not.toBe(await fingerprint(new Blob(["124"])));
});
test("rechaza descarga completa si Storage ignora Range", async () => {
  const old = globalThis.fetch;
  try {
    globalThis.fetch = (async () => new Response("data")) as typeof fetch;
    await expect(readRange(endpoint, 0, 4, 100, AbortSignal.timeout(2000))).rejects.toThrow(
      "parcial",
    );
  } finally {
    globalThis.fetch = old;
  }
});
test("omite mdat de casi 2 GB sin leerlo entero y rechaza moov inválido", async () => {
  const size = 2_000_000_000;
  let total = 0;
  await expect(
    inspectMovie(size, 3600, async (a, b) => {
      total += b - a;
      const header = Buffer.alloc(b - a);
      header.writeUInt32BE(!a ? 16 : a === 16 ? size - 32 : 16);
      header.write(!a ? "ftyp" : a === 16 ? "mdat" : "moov", 4);
      return header;
    }),
  ).rejects.toThrow();
  expect(total).toBeLessThan(140000);
});

import { confirmMovie, inspectStream } from "../src/lib/movie-range.server";
test("finalización privada acepta rangos sin Content-Length y rechaza exceso o truncamiento", async () => {
  const old = globalThis.fetch;
  try {
    for (const n of [4, 5, 3]) {
      globalThis.fetch = (async () =>
        new Response(new Uint8Array(n), {
          status: 206,
          headers: { "Content-Range": "bytes 0-3/100" },
        })) as typeof fetch;
      const read = readRange(endpoint, 0, 4, 100, AbortSignal.timeout(2000));
      if (n === 4) expect((await read).length).toBe(4);
      else await expect(read).rejects.toThrow();
    }
  } finally {
    globalThis.fetch = old;
  }
});
test("solo confirma el objeto exacto de la carpeta de la sesión y con el tamaño real", async () => {
  const list = async (owner: string) => ({
    data: [{ name: "archivo-extra", metadata: { size: 10, mimetype: "video/mp4" } }],
  });
  const bucket = {
    list,
    info: async (path: string) => {
      expect(path).toBe("usuario/archivo");
      return { data: null };
    },
  };
  await expect(confirmMovie(bucket, "usuario", "archivo", 10, 3600)).rejects.toThrow("metadata");
  await expect(confirmMovie(bucket, "usuario", "archivo-extra", 11, 3600)).rejects.toThrow("size");
});

test("el video pequeño privado se valida sin Range y nunca se acepta truncado", async () => {
  const size = 15056331;
  const bucket = {
    list: async () => ({ data: [{ name: "clip", metadata: { size, mimetype: "video/mp4" } }] }),
    download: async (path: string) => {
      expect(path).toBe("person/clip");
      return { data: new Blob(["partial"]) };
    },
  };
  await expect(confirmMovie(bucket, "person", "clip", size, 3600)).rejects.toThrow("truncated");
  await expect(
    confirmMovie(
      { ...bucket, download: async () => ({ data: new Blob([new Uint8Array(size)]) }) },
      "person",
      "clip",
      size,
      3600,
    ),
  ).rejects.toThrow("Se necesita");
});
test("no materializa archivos grandes ni lee objetos de tamaño distinto", async () => {
  const size = 2000000000;
  let downloaded = false;
  const bucket = {
    list: async () => ({ data: [{ name: "clip", metadata: { size, mimetype: "video/mp4" } }] }),
    download: () => ({
      then: () => {
        downloaded = true;
      },
      asStream: () => ({ data: null, error: true }),
    }),
    createSignedUrl: async () => ({ data: null }),
  };
  await expect(confirmMovie(bucket, "person", "clip", 15056331, 3600)).rejects.toThrow("size");
  await expect(confirmMovie(bucket, "person", "clip", size, 3600)).rejects.toThrow("stream");
  expect(downloaded).toBe(false);
});
test("lectura secuencial descarta el último mdat de 2 GB sin solicitar el cuerpo", async () => {
  const buf = Buffer.alloc(24);
  buf.writeUInt32BE(16);
  buf.write("ftyp", 4);
  buf.write("isom", 8);
  buf.writeUInt32BE(2_000_000_000 - 16, 16);
  buf.write("mdat", 20);
  let n = 0,
    closed = false;
  const stream = new ReadableStream<Uint8Array>(
    {
      pull(c) {
        if (n >= buf.length) throw Error("leyó más de lo necesario");
        c.enqueue(buf.subarray(n, n + 1));
        n++;
      },
      cancel() {
        closed = true;
      },
    },
    { highWaterMark: 0 },
  );
  await expect(inspectStream(stream, 2_000_000_000, 3600)).rejects.toThrow("Se necesita");
  expect(closed).toBe(true);
  expect(n).toBe(24);
});
test("si faltan metadatos al final se detiene la confirmación", async () => {
  const buf = Buffer.alloc(24);
  buf.writeUInt32BE(16);
  buf.write("ftyp", 4);
  buf.writeUInt32BE(100, 16);
  buf.write("mdat", 20);
  await expect(inspectStream(new Blob([buf]).stream(), 53638976, 3600)).rejects.toThrow(
    "truncated",
  );
});

test("reutiliza la lectura previa del mismo video y permite reintentar si falla", async () => {
  const video = new Blob(["demo"]);
  const slice = video.slice.bind(video);
  let reads = 0;
  video.slice = (...args) => {
    if (++reads === 1) throw Error("interrumpido");
    return slice(...args);
  };
  await expect(fingerprint(video)).rejects.toThrow("interrumpido");
  const prepared = fingerprint(video);
  expect(fingerprint(video)).toBe(prepared);
  expect(await fingerprint(video)).toBe(await fingerprint(new Blob(["demo"])));
  expect(reads).toBe(2);
});
