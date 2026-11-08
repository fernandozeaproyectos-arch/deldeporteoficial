import { expect, test } from "bun:test";
import {
  CoverRegistry,
  deferUnverifiedCovers,
  loadCoverRegistry,
  type CoverClaim,
} from "../src/lib/cover-registry.server";
import { imageHash } from "../src/lib/cover-image";
import { runRssMaintenance, rssCycleWindow } from "../src/lib/rss-cycle-budget";
const old: CoverClaim = {
  id: "old",
  image_url: "https://cdn.example/old.jpg",
  image_original_url: null,
  image_source_url: null,
  source_url: "https://medio.example/old",
  category: "futbol",
  title: "Noticia anterior",
  status: "published",
  created_at: "2026-11-07T12:00:00Z",
  updated_at: "2026-11-07T12:00:00Z",
};
const freshFingerprint = { sha256: "2".repeat(64), visual: ["0f0f0f0f0f0f0f0f"] };
function reader(claims: CoverClaim[], cached: Array<{ key: string; value: string }> = []) {
  const queries: string[] = [];
  return {
    queries,
    client: {
      from: (table: string) => {
        let prefix = "";
        const query = {
          select: () => query,
          order: () => query,
          limit: () => query,
          gt: () => query,
          like: (_key: string, value: string) => {
            prefix = value;
            return query;
          },
          then: (resolve: (r: unknown) => unknown) => {
            queries.push(`${table}:${prefix}`);
            const data =
              table === "articles" ? claims : prefix.startsWith("cover-fingerprint") ? cached : [];
            return Promise.resolve(resolve({ data: structuredClone(data), error: null }));
          },
        };
        return query;
      },
    },
  };
}
function writer(options: { error?: boolean; stale?: boolean } = {}) {
  const writes: Array<Record<string, unknown>> = [];
  const client = {
    from: () => ({
      update: (patch: Record<string, unknown>) => {
        const filters: Array<[string, unknown]> = [];
        const query = {
          eq: (key: string, value: unknown) => {
            filters.push([key, value]);
            return query;
          },
          is: (key: string, value: unknown) => {
            filters.push([key, value]);
            return query;
          },
          select: () => query,
          maybeSingle: async () => {
            writes.push({ patch, filters });
            return {
              data: options.stale ? null : { id: "old" },
              error: options.error ? { message: "database unavailable" } : null,
            };
          },
        };
        return query;
      },
    }),
  };
  return { client, writes };
}
test("cargar el registro para publicar no descarga fotos antiguas ni hace una consulta por fotografía", async () => {
  const { client, queries } = reader([old]);
  const original = globalThis.fetch;
  let networkCalls = 0;
  globalThis.fetch = (async () => {
    networkCalls++;
    return new Response("", { status: 404 });
  }) as typeof fetch;
  try {
    const registry = await loadCoverRegistry(client as never);
    expect(registry.claims).toHaveLength(1);
    expect(networkCalls).toBe(0);
    expect(queries.filter((q) => q.startsWith("app_secrets:cover-fingerprint"))).toHaveLength(1);
  } finally {
    globalThis.fetch = original;
  }
});
test("las huellas antiguas se leen juntas desde la caché privada existente", async () => {
  const key = `cover-fingerprint:${await imageHash(new TextEncoder().encode(old.image_url!))}`;
  const { client } = reader([old], [{ key, value: JSON.stringify(freshFingerprint) }]);
  expect((await loadCoverRegistry(client as never)).claims[0]!.fingerprint).toEqual(
    freshFingerprint,
  );
});
test("una portada antigua incierta pasa a revisión sin paralizar una noticia nueva con foto verificada", async () => {
  const registry = new CoverRegistry([{ ...old }]);
  const { client, writes } = writer();
  let leases = 0;
  expect(registry.reason("https://cdn.example/fresh.jpg", freshFingerprint, "new")).not.toBeNull();
  expect(
    await deferUnverifiedCovers(client as never, registry, async () => {
      leases++;
    }),
  ).toBe(1);
  expect(leases).toBe(1);
  expect(registry.claims[0]!.status).toBe("review");
  expect(registry.reason("https://cdn.example/fresh.jpg", freshFingerprint, "new")).toBeNull();
  const patch = writes[0]!.patch as Record<string, unknown>;
  expect(patch.content).toBeUndefined();
  expect(patch.image_url).toBeUndefined();
  expect(patch.published_at).toBeUndefined();
  expect(writes[0]!.filters).toContainEqual(["updated_at", old.updated_at]);
});
test("no aprueba fotos si falla la transición segura a revisión", async () => {
  const registry = new CoverRegistry([{ ...old }]);
  const { client } = writer({ error: true });
  await expect(deferUnverifiedCovers(client as never, registry, async () => {})).rejects.toThrow();
  expect(registry.claims[0]!.status).toBe("published");
  expect(registry.reason("https://cdn.example/new.jpg", freshFingerprint, "new")).not.toBeNull();
});
test("no sobrescribe cambios concurrentes del editor", async () => {
  const registry = new CoverRegistry([{ ...old }]);
  const { client } = writer({ stale: true });
  expect(await deferUnverifiedCovers(client as never, registry, async () => {})).toBe(0);
  expect(registry.claims[0]!.status).toBe("published");
});
test("un error de mantenimiento no pierde publicaciones ni cancela las tareas restantes", async () => {
  const window = rssCycleWindow(() => 1000);
  const created = ["noticia-nueva"];
  const errors: unknown[] = [];
  let second = false;
  await runRssMaintenance(
    window,
    [
      async () => {
        throw new Error("imagen antigua caída");
      },
      async () => {
        second = true;
      },
    ],
    (error) => errors.push(error),
  );
  expect(created).toEqual(["noticia-nueva"]);
  expect(errors).toHaveLength(1);
  expect(second).toBe(true);
});
test("el mantenimiento se aplaza al agotarse el margen y se reserva el cierre del ciclo", async () => {
  let time = 0;
  const window = rssCycleWindow(() => time);
  let ran = false;
  time = 96_000;
  await runRssMaintenance(
    window,
    [
      async () => {
        ran = true;
      },
    ],
    () => {},
  );
  expect(ran).toBe(false);
});
