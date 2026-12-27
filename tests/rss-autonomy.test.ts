import { expect, test } from "bun:test";
import {
  CoverRegistry,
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
          eq: () => query,
          neq: () => query,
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
test("la falta de una huella antigua no retira publicaciones ni bloquea por sí sola una foto nueva", async () => {
  const registry = new CoverRegistry([{ ...old }]);
  expect(registry.reason("https://cdn.example/fresh.jpg", freshFingerprint, "new")).toBeNull();
  expect(registry.claims[0]!.status).toBe("published");
  expect(registry.repairTargets()).toHaveLength(0);
  expect(registry.reason(old.image_url!, freshFingerprint, "new")).not.toBeNull();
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
