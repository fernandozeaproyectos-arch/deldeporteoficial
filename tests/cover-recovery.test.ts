import { expect, test } from "bun:test";
import { encode as encodePng } from "fast-png";
import {
  COVER_PATH,
  coverContentType,
  coverRequestSources,
  hasReadyCover,
  ownCoverPath,
  verifiedCoverMetadata,
} from "../src/lib/cover-delivery";
import { deliverAssignedCover } from "../src/lib/cover-delivery.server";
import { coverFingerprint, fingerprintSuffix } from "../src/lib/cover-fingerprint.server";
import { verifiablePhoto } from "../src/lib/cover-photo.server";
const id = "d71bb37e-9bb5-49e5-8417-045d393f9806";
function photo(other = false) {
  const data = new Uint8Array(800 * 450 * 3);
  for (let y = 0; y < 450; y++)
    for (let x = 0; x < 800; x++) {
      const i = (y * 800 + x) * 3;
      data[i] = other ? (y * 3 + x * 7) % 255 : Math.floor(x / 4) % 255;
      data[i + 1] = (y + x) % 255;
      data[i + 2] = other ? 230 : 43;
    }
  return encodePng({ width: 800, height: 450, channels: 3, data });
}
const original = photo();
function clientFor(article: Record<string, unknown> | null, file: Uint8Array | null) {
  const repairs: string[] = [];
  const filters: Array<[string, unknown]> = [];
  const query = {
    select: () => query,
    eq: (key: string, value: unknown) => {
      filters.push([key, value]);
      return query;
    },
    maybeSingle: async () => ({ data: article, error: null }),
  };
  const client = {
    from: (table: string) =>
      table === "app_secrets"
        ? {
            upsert: async (data: { key: string }) => {
              repairs.push(data.key);
              return { error: null };
            },
          }
        : query,
    storage: {
      from: () => ({
        download: async () => ({
          data: file ? new Blob([file as Uint8Array<ArrayBuffer>], { type: "image/png" }) : null,
          error: file ? null : { message: "missing" },
        }),
      }),
    },
  };
  return { client, repairs, filters };
}
async function record() {
  const fp = await coverFingerprint(original);
  return {
    id,
    image_url: `https://www.deldeporte.com/api/public/article-image?path=${encodeURIComponent(`${id}/123-${fingerprintSuffix(fp)}.png`)}`,
    image_original_url: "https://cdn.example/actual.png",
    image_source_url: "https://cdn.example/actual.png",
    image_status: "stored",
    source_url: "https://medio.example/noticia",
  };
}

test("sirve los archivos propios desde el dominio actual y conserva una recuperación por artículo", () => {
  const path = `${id}/123-abcdef.png`;
  expect(
    coverRequestSources(
      `https://www.deldeporte.com/api/public/article-image?path=${encodeURIComponent(path)}`,
      id,
    ),
  ).toEqual([
    `/api/public/article-image?path=${encodeURIComponent(path)}`,
    `/api/public/article-image?article=${id}`,
  ]);
  expect(COVER_PATH.test("../secret")).toBe(false);
  expect(ownCoverPath("https://cdn.example/photo.jpg")).toBeNull();
});
test("las noticias sin portada real lista no entran al listado público", () => {
  expect(
    hasReadyCover({ image_url: "https://www.deldeporte.com/respaldo/futbol-neutral.jpg" }),
  ).toBe(false);
  expect(
    hasReadyCover({ image_url: "https://cdn.example/image.png", image_status: "missing" }),
  ).toBe(false);
  expect(
    hasReadyCover({ image_url: "https://cdn.example/image.png", image_status: "stored" }),
  ).toBe(true);
});
test("una foto almacenada se sirve sin depender de una llamada HTTP al dominio público", async () => {
  const { client, filters, repairs } = clientFor(await record(), original);
  const response = await deliverAssignedCover(
    id,
    client as never,
    (async () => {
      throw new Error("No external request");
    }) as typeof fetch,
  );
  expect(response.status).toBe(200);
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(original);
  expect(filters).toContainEqual(["status", "published"]);
  expect(repairs).toHaveLength(0);
});
test("si falta el archivo almacenado recupera la foto real asignada y solicita reparación privada", async () => {
  const { client, repairs } = clientFor(await record(), null);
  let referer = "";
  const response = await deliverAssignedCover(
    id,
    client as never,
    (async (url: string, init?: RequestInit) => {
      expect(url).toBe("https://cdn.example/actual.png");
      referer = new Headers(init?.headers).get("referer") ?? "";
      return new Response(original as Uint8Array<ArrayBuffer>, {
        headers: { "content-type": "image/png" },
      });
    }) as typeof fetch,
  );
  expect(response.status).toBe(200);
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(original);
  expect(referer).toBe("https://medio.example/noticia");
  expect(repairs).toEqual([`cover-repair:${id}`]);
});
test("no sustituye una portada rota por una foto distinta que apareció después en la misma URL", async () => {
  const { client, repairs } = clientFor(await record(), null);
  const response = await deliverAssignedCover(
    id,
    client as never,
    (async () => new Response(photo(true) as Uint8Array<ArrayBuffer>)) as typeof fetch,
  );
  expect(response.status).toBe(404);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(repairs).toHaveLength(1);
});
test("no sirve portadas de una revisión ni fondos genéricos como si fueran fotos reales", async () => {
  const empty = clientFor(null, null);
  expect((await deliverAssignedCover(id, empty.client as never)).status).toBe(404);
  const generic = clientFor(
    { image_url: "https://www.deldeporte.com/respaldo/futbol-neutral.jpg" },
    null,
  );
  expect((await deliverAssignedCover(id, generic.client as never)).status).toBe(404);
});
test("normaliza WebP usando sólo la misma foto declarada, sin buscar otra imagen", async () => {
  const bytes = new Uint8Array(32);
  bytes.set([82, 73, 70, 70], 0);
  bytes.set([87, 69, 66, 80], 8);
  bytes.set([86, 80, 56, 88], 12);
  let requested = "";
  const result = await verifiablePhoto(
    "https://cdn.example/original.webp",
    bytes,
    "image/webp",
    (async (url: string) => {
      requested = url;
      return new Response(original as Uint8Array<ArrayBuffer>, {
        headers: { "content-type": "image/jpeg" },
      });
    }) as typeof fetch,
  );
  expect(result).toEqual(original);
  expect(new URL(requested).searchParams.get("url")).toBe("cdn.example/original.webp");
  expect(new URL(requested).searchParams.get("output")).toBe("jpg");
});

test("al corregir una foto en el CMS elimina el estado missing y conserva sólo sus propias referencias", () => {
  const url = "https://cdn.example/foto-nueva.png";
  const metadata = verifiedCoverMetadata(
    url,
    "https://cdn.example/old.png",
    null,
    "2026-11-07T22:00:00Z",
  );
  expect(metadata.image_status).toBe("stored");
  expect(metadata.image_original_url).toBe(url);
  expect(hasReadyCover({ image_url: url, ...metadata })).toBe(true);
  expect(verifiedCoverMetadata(url, url, undefined, "2026-11-07T22:00:00Z")).toEqual({});
});

test("la entrega reconoce las firmas AVIF y WebP sin confundirlas con HTML", () => {
  const avif = new Uint8Array(32);
  avif.set(new TextEncoder().encode("ftypavif"), 4);
  expect(coverContentType(avif)).toBe("image/avif");
  const webp = new Uint8Array(32);
  webp.set(new TextEncoder().encode("RIFF"), 0);
  webp.set(new TextEncoder().encode("WEBP"), 8);
  expect(coverContentType(webp)).toBe("image/webp");
  expect(coverContentType(new TextEncoder().encode("<!doctype html>"))).toBeNull();
});
