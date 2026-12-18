import { test, expect } from "bun:test";
import { actions, person } from "../src/lib/bureau";
import { finishRun, reconcileRuns } from "../src/lib/rss-log.server";
const base = {
  name: "Equipo",
  city: "Madrid",
  country: "España",
  slug: "prueba",
  bio: "",
  portrait: "",
  instagram: "",
  youtube: "",
  tiktok: "",
  visible: false,
};
test("no aceptar identidad privada ni esquemas o dominios de terceros en redes", () => {
  expect(person.safeParse(base).success).toBe(true);
  for (const extra of [
    { account: "other" },
    { instagram: "https://instagram.com.example.invalid/" },
    { portrait: "javascript:alert(1)" },
    { tiktok: "https://example.invalid@tiktok.com/" },
  ])
    expect(person.safeParse({ ...base, ...extra }).success).toBe(false);
});
test("los envíos solo incluyen campos editoriales y vídeos YouTube", () => {
  const draft = {
    op: "write",
    item: null,
    headline: "Cobertura",
    body: "Texto",
    summary: "",
    section: "futbol",
    send: false,
    format_name: "Short",
    project: null,
    video: "https://youtube.com/shorts/abcdefghijk",
    status: "published",
    author: "Otro",
  };
  const parsed = actions.parse(draft);
  expect(parsed).not.toHaveProperty("status");
  expect(parsed).not.toHaveProperty("author");
  expect(
    actions.safeParse({ ...draft, video: "https://example.invalid/shorts/abcdefghijk" }).success,
  ).toBe(false);
});
function mock(errors: boolean[]) {
  const updates: any[] = [],
    filters: any[] = [];
  const db: any = {
    from: () => db,
    update: (p: any) => {
      updates.push(p);
      return db;
    },
    eq: (...args: any[]) => {
      filters.push(args);
      return db;
    },
    is: (...args: any[]) => {
      filters.push(args);
      return db;
    },
    in: (...args: any[]) => {
      filters.push(args);
      return db;
    },
    lt: (...args: any[]) => {
      filters.push(args);
      return db;
    },
    get error() {
      return errors.shift();
    },
  };
  return { updates, filters, db };
}
const summary = {
  finished_at: "2026-01-01T00:00:00Z",
  published: 3,
  outcome: "publicado",
  error: null,
};
test("una escritura de cierre fallida reintenta solo el resumen, sin publicar de nuevo", async () => {
  const { db, updates, filters } = mock([true, false]);
  await finishRun(db, "run", summary, () => ({ detail: "large" }));
  expect(updates).toHaveLength(2);
  expect(updates[1]).toMatchObject(summary);
  expect(updates[1]).not.toHaveProperty("detail");
  expect(filters).toEqual([
    ["id", "run"],
    ["finished_at", null],
    ["id", "run"],
    ["finished_at", null],
  ]);
});
test("recuperar un fallo al construir el diagnóstico", async () => {
  const { db, updates } = mock([false]);
  await finishRun(db, "run", summary, () => {
    throw Error("bad detail");
  });
  expect(updates[0]).toMatchObject(summary);
});
test("señalar un fallo de cierre persistente", async () => {
  const { db } = mock([true, true]);
  await expect(finishRun(db, "run", summary, () => ({}))).rejects.toThrow();
});
test("conciliar solo ciclos abiertos anteriores al vencimiento conservando contadores", async () => {
  const { db, updates, filters } = mock([false]);
  await reconcileRuns(db, 600000);
  expect(updates[0]).not.toHaveProperty("published");
  expect(filters).toEqual([
    ["finished_at", null],
    ["outcome", ["running", "publicando"]],
    ["started_at", new Date(0).toISOString()],
  ]);
});
import { jobKeys, jobToken } from "../src/lib/job-credentials";
test("las claves opcionales de imágenes e Instagram se limitan a su proceso", () => {
  const rss = jobKeys("/api/public/hooks/generate-news");
  const instagram = jobKeys("/api/public/hooks/publish-instagram");
  const images = jobKeys("/api/public/hooks/refresh-images");
  const shared = [{ key: "rss_cron_token", value: "example" }];
  const rows = [
    ...shared,
    { key: "instagram_publish_cron_token", value: "ig" },
    { key: "image_refresh_cron_token", value: "photo" },
  ];
  expect(jobToken(instagram, shared)).toBe("example");
  expect(jobToken(instagram, rows)).toBe("ig");
  expect(jobToken(images, rows)).toBe("photo");
  expect(jobToken(rss, rows)).toBe("example");
  expect(jobToken(images, [...shared, { key: images[0], value: "" }])).toBeNull();
  expect(jobToken(rss, [])).toBeNull();
});

test("el ajuste del retrato admite extremos y conserva perfiles sin encuadre", () => {
  for (const portrait_y of [undefined, null, 0, 28, 50, 100])
    expect(person.safeParse({ ...base, portrait_y }).success).toBe(true);
  for (const portrait_y of [-1, 101, 0.5, "arriba"])
    expect(person.safeParse({ ...base, portrait_y }).success).toBe(false);
});
