import { expect, test } from "bun:test";
import { releaseTodaysRssReviews } from "../src/lib/rss-review-release.server";

type Row = {
  id: number;
  slug: string;
  status: string;
  author: string;
  created_at: string;
  review_reason: string;
  content: string;
  published_at?: string;
  updated_at?: string;
};
function fixture(rows: Row[]) {
  return {
    from: () => {
      let matching = [...rows];
      let patch: Record<string, string> | undefined;
      const query = {
        select: (_fields: string) => query,
        eq: (key: string, value: string) => {
          matching = matching.filter(
            (r) => (r as unknown as Record<string, string>)[key] === value,
          );
          return query;
        },
        gte: (key: string, value: string) => {
          matching = matching.filter((r) => (r as unknown as Record<string, string>)[key] >= value);
          return query;
        },
        lte: (key: string, value: string) => {
          matching = matching.filter((r) => (r as unknown as Record<string, string>)[key] <= value);
          return query;
        },
        in: (_key: string, ids: number[]) => {
          matching = matching.filter((r) => ids.includes(r.id));
          return query;
        },
        order: () => query,
        limit: (count: number) => {
          matching = matching.slice(0, count);
          return query;
        },
        update: (values: Record<string, string>) => {
          patch = values;
          return query;
        },
        then: (resolve: (value: unknown) => unknown) => {
          if (patch) for (const row of matching) Object.assign(row, patch);
          return Promise.resolve(resolve({ data: matching, error: null }));
        },
      };
      return query;
    },
  };
}
const now = new Date("2026-11-07T21:00:00Z");
const row = (id: number, overrides: Partial<Row> = {}): Row => ({
  id,
  slug: `noticia-${id}`,
  status: "review",
  author: "Redacción DelDeporte",
  created_at: "2026-11-07T15:00:00Z",
  review_reason: "Titular truncado. Cita sin atribución.",
  content: "Contenido original guardado",
  ...overrides,
});
test("libera toda la cola de hoy, conserva textos y advertencias y no impone un cupo de 200", async () => {
  const rows = Array.from({ length: 350 }, (_, i) => row(i));
  let leased = 0;
  const reported: string[] = [];
  const total = await releaseTodaysRssReviews(
    fixture(rows) as never,
    async () => {
      leased++;
    },
    async (slugs) => {
      reported.push(...slugs);
    },
    now,
  );
  expect(total).toBe(350);
  expect(reported).toHaveLength(350);
  expect(leased).toBe(2);
  for (const item of rows) {
    expect(item.status).toBe("published");
    expect(item.review_reason).toBe("Titular truncado. Cita sin atribución.");
    expect(item.content).toBe("Contenido original guardado");
    expect(item.published_at).toBe(now.toISOString());
  }
});
test("sólo libera revisiones RSS de hoy y respeta archivadas, publicadas y otros autores", async () => {
  const rows = [
    row(1),
    row(2, { created_at: "2026-11-07T04:59:59Z" }),
    row(3, { status: "archived" }),
    row(4, { status: "published" }),
    row(5, { author: "Editora" }),
    row(6, { created_at: "2026-11-08T15:00:00Z" }),
  ];
  expect(
    await releaseTodaysRssReviews(
      fixture(rows) as never,
      async () => {},
      async () => {},
      now,
    ),
  ).toBe(1);
  expect(rows.map((r) => r.status)).toEqual([
    "published",
    "review",
    "archived",
    "published",
    "review",
    "review",
  ]);
});
test("no modifica nada si pierde la reserva privada", async () => {
  const rows = [row(1)];
  await expect(
    releaseTodaysRssReviews(
      fixture(rows) as never,
      async () => {
        throw new Error("reserva perdida");
      },
      async () => {},
      now,
    ),
  ).rejects.toThrow("reserva perdida");
  expect(rows[0]!.status).toBe("review");
});
