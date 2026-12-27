import { expect, test } from "bun:test";
import { decode as decodePng, encode as encodePng } from "fast-png";
import { encode as encodeJpeg } from "jpeg-js";
import {
  coverFingerprint,
  fingerprintFromUrl,
  fingerprintSuffix,
  visuallyRepeated,
} from "../src/lib/cover-fingerprint.server";
import { CoverRegistry, type CoverClaim } from "../src/lib/cover-registry.server";
import { coverAssetKey } from "../src/lib/cover-uniqueness";
import { resolveCover } from "../src/lib/cover-image.server";

async function photo(seed: number) {
  let n = seed;
  const random = () => {
    n = (n * 1664525 + 1013904223) >>> 0;
    return n;
  };
  const width = 1200,
    height = 675,
    data = new Uint8Array(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 23;
    data[i + 1] = 44;
    data[i + 2] = 67;
    data[i + 3] = 255;
  }
  for (let shape = 0; shape < 90; shape++) {
    const left = random() % width,
      top = random() % height,
      w = 20 + (random() % 240),
      h = 20 + (random() % 180);
    const r = random() % 256,
      g = random() % 256,
      b = random() % 256;
    for (let y = top; y < Math.min(height, top + h); y++)
      for (let x = left; x < Math.min(width, left + w); x++) {
        const i = (y * width + x) * 4;
        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
      }
  }
  return Buffer.from(encodePng({ width, height, data, channels: 4, depth: 8 }));
}
function transformed(png: Uint8Array, width: number, height: number, mirror = false) {
  const image = decodePng(png),
    data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const sx = Math.floor(((mirror ? width - 1 - x : x) * image.width) / width),
        sy = Math.floor((y * image.height) / height);
      for (let c = 0; c < 4; c++)
        data[(y * width + x) * 4 + c] = image.data[(sy * image.width + sx) * 4 + c]!;
    }
  return encodeJpeg({ data, width, height }, 85).data;
}
const claim = (overrides: Partial<CoverClaim> = {}): CoverClaim => ({
  id: "old",
  image_url: "https://cdn.example/used.jpg",
  image_original_url: "https://cdn.example/original.jpg",
  image_source_url: null,
  source_url: "https://medio.example/noticia",
  category: "futbol",
  title: "Noticia anterior",
  status: "published",
  created_at: "2026-11-07T15:00:00Z",
  ...overrides,
});

test("detecta la misma foto tras cambiar formato, tamaño, compresión y orientación horizontal", async () => {
  const png = await photo(42);
  const first = await coverFingerprint(png);
  const resized = transformed(png, 1600, 900);
  const mirrored = transformed(png, 1200, 675, true);
  expect(visuallyRepeated(first, await coverFingerprint(resized))).toBe(true);
  expect(visuallyRepeated(first, await coverFingerprint(mirrored))).toBe(true);
  expect(visuallyRepeated(first, await coverFingerprint(await photo(93456)))).toBe(false);
});
test("una portada conserva su huella al guardarse en una URL distinta", async () => {
  const fp = await coverFingerprint(await photo(73));
  const url = `https://www.deldeporte.com/api/public/article-image?path=${encodeURIComponent(`d71bb37e-9bb5-49e5-8417-045d393f9806/123-${fingerprintSuffix(fp)}.png`)}`;
  expect(fingerprintFromUrl(url)).toEqual(fp);
});
test("las variantes de tamaño y seguimiento de un mismo archivo no se consideran fotos distintas", () => {
  expect(coverAssetKey("https://cdn.example/photo-1200x675.jpg?w=1200&q=80&utm_source=x")).toBe(
    coverAssetKey("https://cdn.example/photo.jpg?w=800&q=90"),
  );
});
test("no permite la portada de otra noticia aunque ambas tengan la misma fuente; sí permite conservar la propia", async () => {
  const fp = await coverFingerprint(await photo(42));
  const registry = new CoverRegistry([claim({ fingerprint: fp })]);
  expect(registry.reason("https://other.example/different-name.webp", fp, "new")).not.toBeNull();
  expect(registry.reason("https://other.example/different-name.webp", fp, "old")).toBeNull();
});
test("una huella ausente no equivale a una portada rota ni retira la noticia publicada", async () => {
  const registry = new CoverRegistry([claim()]);
  expect(
    registry.reason(
      "https://other.example/new.jpg",
      await coverFingerprint(await photo(22)),
      "new",
    ),
  ).toBeNull();
  expect(registry.repairTargets()).toHaveLength(0);
});
test("reconoce portadas genéricas y duplicadas anteriores para corregirlas", async () => {
  const fp = await coverFingerprint(await photo(42));
  const registry = new CoverRegistry([
    claim({ fingerprint: fp }),
    claim({ id: "second", fingerprint: fp, created_at: "2026-11-07T16:00:00Z" }),
    claim({ id: "generic", image_url: "https://www.deldeporte.com/respaldo/futbol-neutral.jpg" }),
  ]);
  expect(
    registry
      .repairTargets()
      .map((item) => item.id)
      .sort(),
  ).toEqual(["generic", "second"]);
});
test("si la primera foto está repetida, prueba la siguiente foto real en lugar de compartir el respaldo", async () => {
  const first = await photo(42),
    second = await photo(93456);
  const registry = new CoverRegistry([claim({ fingerprint: await coverFingerprint(first) })]);
  const uploaded: string[] = [];
  const client = {
    storage: {
      from: () => ({
        upload: async (path: string) => {
          uploaded.push(path);
          return { error: null };
        },
      }),
    },
  };
  const cover = await resolveCover({
    pageUrl: "https://medio.example/nueva",
    category: "futbol",
    credit: "Medio",
    registry,
    client: client as never,
    candidates: [
      { url: "https://cdn.example/one.png", origin: "og:image" },
      { url: "https://cdn.example/two.png", origin: "figure" },
    ],
    fetchImpl: (async (url: string) =>
      new Response(url.endsWith("one.png") ? first : second, {
        headers: { "content-type": "image/png" },
      })) as typeof fetch,
  });
  expect(cover.image_status).toBe("stored");
  expect(cover.image_original_url).toBe("https://cdn.example/two.png");
  expect(uploaded).toHaveLength(1);
  expect(cover.image_url).not.toContain("/respaldo/");
});
test("sin una fotografía distinta devuelve motivo de revisión y nunca una imagen genérica", async () => {
  const first = await photo(42);
  const registry = new CoverRegistry([claim({ fingerprint: await coverFingerprint(first) })]);
  const cover = await resolveCover({
    pageUrl: "https://medio.example/nueva",
    category: "futbol",
    credit: "Medio",
    registry,
    client: {} as never,
    candidates: [{ url: "https://cdn.example/one.png", origin: "og:image" }],
    fetchImpl: (async () =>
      new Response(first, { headers: { "content-type": "image/png" } })) as typeof fetch,
  });
  expect(cover.image_url).toBeNull();
  expect(cover.image_status).toBe("suspicious_duplicate");
  expect(cover.image_rejection_reason).toContain("fotografía");
});

test("una promoción de ViX queda marcada para reparación aunque esté almacenada", () => {
  const item = claim({
    id: "promo",
    image_original_url: "https://www.tudn.com/_next/image?url=https%3A%2F%2Fimages.vix.com%2Fprd%2Fvideos%2Fvideo%3Amcp%3A4978723%2Fpromo&w=1280&q=75",
  });
  expect(new CoverRegistry([item]).repairTargets().map((target) => target.id)).toEqual(["promo"]);
});

test("una nota publicada sin foto exclusiva sigue publicada y no se reintenta en cada carga", async () => {
  const { repairPublishedCovers } = await import("../src/lib/cover-repair.server");
  const item = claim({
    source_url: null,
    image_url: "https://www.deldeporte.com/respaldo/futbol-neutral.jpg",
    updated_at: "2026-11-07T15:00:00Z",
  });
  const registry = new CoverRegistry([item]);
  let patch: Record<string, unknown> = {};
  let writes = 0;
  const query = {
    eq: () => query,
    is: () => query,
    select: () => query,
    maybeSingle: async () => ({ data: { id: item.id }, error: null }),
  };
  const client = {
    from: (table: string) =>
      table === "app_secrets"
        ? { delete: () => ({ eq: async () => ({ error: null }) }) }
        : {
            update: (data: Record<string, unknown>) => {
              patch = data;
              writes++;
              return query;
            },
          },
  };
  expect(await repairPublishedCovers(client as never, registry, async () => {})).toBe(0);
  expect(patch.status).toBeUndefined();
  expect(patch.image_url).toBeUndefined();
  expect(String(patch.image_rejection_reason)).toStartWith("Portada exclusiva: ");
  expect(patch.content).toBeUndefined();
  expect(patch.published_at).toBeUndefined();
  expect(registry.claims[0]!.status).toBe("published");
  await repairPublishedCovers(client as never, registry, async () => {});
  expect(writes).toBe(1);
});

test("la auditoría no sobrescribe una noticia que el editor cambió mientras se revisaba", async () => {
  const { repairPublishedCovers } = await import("../src/lib/cover-repair.server");
  const item = claim({ source_url: null, image_url: null, updated_at: "2026-11-07T15:00:00Z" });
  const registry = new CoverRegistry([item]);
  const query = {
    eq: () => query,
    is: () => query,
    select: () => query,
    maybeSingle: async () => ({ data: null, error: null }),
  };
  const client = { from: () => ({ update: () => query }) };
  expect(await repairPublishedCovers(client as never, registry, async () => {})).toBe(0);
  expect(registry.claims[0]!.status).toBe("published");
});
