import { expect, test } from "bun:test";
import { withRssCycleLease } from "../src/lib/rss-cycle-lease.server";
import { RSS_PUBLICATION_MODE, PUBLICATION_INTERVAL_MINUTES } from "../src/lib/editorial-policy";

test("la publicación continua no se detiene en dos ni en 80 resultados", async () => {
  expect(RSS_PUBLICATION_MODE).toBe("continuous");
  expect(PUBLICATION_INTERVAL_MINUTES).toBe(30);
  const calls: string[] = [];
  const client = {
    rpc: async (name: string) => {
      calls.push(name);
      return { data: true, error: null };
    },
  };
  const result = await withRssCycleLease(client as never, async (assertLease) => {
    const created: string[] = [];
    for (let i = 0; i < 100; i++) {
      await assertLease();
      created.push(`nota-${i}`);
    }
    return { created };
  });
  expect(result.created).toHaveLength(100);
  expect(calls[0]).toBe("acquire_owned_rss_cycle");
  expect(calls.at(-1)).toBe("release_owned_rss_cycle");
});
test("un segundo ciclo no empieza mientras el lease esté ocupado", async () => {
  let ran = false;
  const client = { rpc: async () => ({ data: false, error: null }) };
  const result = await withRssCycleLease(client as never, async () => {
    ran = true;
    return { created: ["x"] };
  });
  expect(ran).toBe(false);
  expect(result.created).toEqual([]);
});
test("la pérdida del lease bloquea nuevas escrituras y libera sólo su propietario", async () => {
  const owners: string[] = [];
  const client = {
    rpc: async (name: string, args: { p_owner: string }) => {
      owners.push(args.p_owner);
      return { data: name !== "renew_owned_rss_cycle", error: null };
    },
  };
  let published = false;
  await expect(
    withRssCycleLease(client as never, async (assertLease) => {
      await assertLease();
      published = true;
      return { created: ["x"] };
    }),
  ).rejects.toThrow("perdió su reserva");
  expect(published).toBe(false);
  expect(new Set(owners).size).toBe(1);
});
test("una publicación manual recupera el turno de un proceso cortado, nunca el de uno activo", async () => {
  for (const abandoned of [true, false]) {
    let free = false;
    const filters: [string, string][] = [];
    const query: any = {
      update: () => query, eq: () => query,
      gt: (field: string, value: string) => (filters.push([field, value]), query),
      lt: (field: string, value: string) => (filters.push([field, value]), query),
      select: async () => ((free = abandoned), { data: abandoned ? [{ key: "rss_cycle_lease" }] : [], error: null }),
    };
    const client = { rpc: async (name: string) => ({ data: name === "acquire_owned_rss_cycle" ? free : true, error: null }), from: () => query };
    let ran = false;
    await withRssCycleLease(client as never, async () => ((ran = true), { created: [] }), { reclaim: true });
    expect(ran).toBe(abandoned);
    expect(Date.now() - Date.parse(filters.find(([field]) => field === "updated_at")![1])).toBeGreaterThanOrEqual(150_000);
  }
});
