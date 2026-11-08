import { expect, test } from "bun:test";
import { mergeHomeFeed } from "../src/lib/home-feed";
import {
  restoreCoverDeferredArticles,
  LEGACY_COVER_REVIEW_REASON,
} from "../src/lib/cover-visibility-repair.server";
import { CoverRegistry } from "../src/lib/cover-registry.server";

test("Más deportes conserva cobertura aunque las últimas 200 noticias globales sean de fútbol", () => {
  const global = Array.from({ length: 200 }, (_, id) => ({
    id: String(id),
    category: "futbol",
    published_at: "2026-11-07T22:00:00Z",
  }));
  const other = { id: "golf", category: "otros-deportes", published_at: "2026-11-07T12:00:00Z" };
  const feed = mergeHomeFeed([global, [other]]);
  expect(feed).toHaveLength(201);
  expect(feed.filter((a) => a.category === "otros-deportes")).toEqual([other]);
});
test("una noticia seleccionada en la consulta global y en su categoría no se duplica", () => {
  const row = { id: "golf", category: "otros-deportes", published_at: "2026-11-07T12:00:00Z" };
  expect(mergeHomeFeed([[row], [row]])).toEqual([row]);
});
const makeRow = (overrides: Record<string, unknown> = {}) => ({
  id: "golf",
  title: "Jon Rahm encabeza la clasificación del torneo de golf",
  content: "Jon Rahm completó la jornada del torneo de golf.",
  image_url: "https://cdn.example/golf.jpg",
  review_reason: LEGACY_COVER_REVIEW_REASON,
  image_rejection_reason: LEGACY_COVER_REVIEW_REASON,
  updated_at: "2026-11-07T22:00:00Z",
  scheduled_at: null,
  ...overrides,
});
function clientFor(rows: ReturnType<typeof makeRow>[], stale = false) {
  const writes: Array<Record<string, unknown>> = [];
  const client = {
    from: () => {
      let patch: Record<string, unknown> | undefined;
      const filters: Array<[string, unknown]> = [];
      const query = {
        select: () => query,
        eq: (key: string, value: unknown) => {
          filters.push([key, value]);
          return query;
        },
        is: () => query,
        update: (values: Record<string, unknown>) => {
          patch = values;
          return query;
        },
        maybeSingle: async () => {
          writes.push({ patch, filters });
          return { data: stale ? null : { id: "golf" }, error: null };
        },
        then: (resolve: (r: unknown) => unknown) =>
          Promise.resolve(resolve({ data: rows, error: null })),
      };
      return query;
    },
  };
  return { client, writes };
}
test("recupera sólo publicaciones retiradas por la regla errónea de caché, conservando su fecha y categoría", async () => {
  const { client, writes } = clientFor([makeRow()]);
  let verified = 0;
  const total = await restoreCoverDeferredArticles(
    client as never,
    new CoverRegistry([]),
    async () => {},
    async () => {
      verified++;
      return null;
    },
  );
  expect(total).toBe(1);
  expect(verified).toBe(1);
  const patch = writes[0]!.patch as Record<string, unknown>;
  expect(patch.status).toBe("published");
  expect(patch.image_status).toBe("stored");
  expect(patch.published_at).toBeUndefined();
  expect(patch.category).toBeUndefined();
  expect(patch.content).toBeUndefined();
  expect(writes[0]!.filters).toContainEqual(["updated_at", "2026-11-07T22:00:00Z"]);
});
test("no libera revisiones editoriales ajenas a la regla ni notas con errores o foto repetida", async () => {
  const { client, writes } = clientFor([
    makeRow({ image_rejection_reason: "Portada repetida" }),
    makeRow({
      review_reason: `La cita no aparece en el material de origen. ${LEGACY_COVER_REVIEW_REASON}`,
    }),
    makeRow(),
  ]);
  expect(
    await restoreCoverDeferredArticles(
      client as never,
      new CoverRegistry([]),
      async () => {},
      async () => "Foto duplicada",
    ),
  ).toBe(0);
  expect(writes).toHaveLength(0);
});
test("recuperar una nota programada no la publica antes de su programación", async () => {
  const { client, writes } = clientFor([makeRow({ scheduled_at: "2026-11-09T12:00:00Z" })]);
  expect(
    await restoreCoverDeferredArticles(
      client as never,
      new CoverRegistry([]),
      async () => {},
      async () => null,
    ),
  ).toBe(1);
  expect((writes[0]!.patch as Record<string, unknown>).status).toBe("scheduled");
});
test("no restaura una publicación que el editor modificó concurrentemente", async () => {
  const { client } = clientFor([makeRow()], true);
  expect(
    await restoreCoverDeferredArticles(
      client as never,
      new CoverRegistry([]),
      async () => {},
      async () => null,
    ),
  ).toBe(0);
});

test("la recuperación también mantiene la validación compartida del español", async () => {
  const { client, writes } = clientFor([
    makeRow({
      content:
        "The player won the tournament after the final round and the team celebrated with their fans.",
    }),
  ]);
  expect(
    await restoreCoverDeferredArticles(
      client as never,
      new CoverRegistry([]),
      async () => {},
      async () => null,
    ),
  ).toBe(0);
  expect(writes).toHaveLength(0);
});
