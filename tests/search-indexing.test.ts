import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { ANALYTICS_LEAGUES } from "../src/lib/analytics/football";
import { analyticsHead, leagueBySlug, LEAGUE_SLUGS } from "../src/lib/analytics/leagues";
import { announceNewArticles, INDEXNOW_KEY } from "../src/lib/indexnow.server";
import { analyticsEntries, regionEntries } from "../src/lib/sitemap-pages";

test("cada competición tiene dirección, título y canónica propios", () => {
  const heads = ANALYTICS_LEAGUES.map((l) => analyticsHead(l.id));
  expect(new Set(Object.values(LEAGUE_SLUGS)).size).toBe(ANALYTICS_LEAGUES.length);
  expect(new Set(heads.map((h) => h.links[0].href)).size).toBe(ANALYTICS_LEAGUES.length);
  expect(new Set(heads.map((h) => h.meta[0].title)).size).toBe(ANALYTICS_LEAGUES.length);
  for (const l of ANALYTICS_LEAGUES) expect(leagueBySlug(LEAGUE_SLUGS[l.id])?.id).toBe(l.id);
  expect(leagueBySlug("nope")).toBeUndefined();
  // No title probabilities are promised where the archive is old.
  expect(analyticsHead(262).meta[0].title).not.toContain("probabilidades");
});

test("sitemap: Analytics y sólo etiquetas con notas suficientes", () => {
  expect(analyticsEntries()).toHaveLength(ANALYTICS_LEAGUES.length + 1);
  const row = (title: string, published_at: string) => ({ title, excerpt: "", source_url: null, published_at });
  const rows = [
    ...Array.from({ length: 6 }, (_, i) => row("Liga MX: América vence a Chivas", `2026-12-2${6 - i}`)),
    row("Premier League: Arsenal vence al Chelsea", "2026-12-20"),
  ];
  expect(regionEntries(rows as never)).toEqual([{ path: "/categoria/futbol?etiqueta=mexico", lastmod: "2026-12-26" }]);
});

function fake(slugs: string[], value: string | null) {
  const state = { value };
  const chain = (result: () => unknown) => {
    const c: Record<string, unknown> = { then: (ok: (v: unknown) => void) => ok(result()) };
    for (const m of ["select", "eq", "gte", "lte", "order", "limit", "maybeSingle"]) c[m] = () => c;
    c.upsert = async (r: { value: string }) => ((state.value = r.value), { error: null });
    return c;
  };
  const client = {
    from: (t: string) =>
      chain(() =>
        t === "articles"
          ? { data: slugs.map((slug) => ({ slug })), error: null }
          : { data: state.value === null ? null : { value: state.value }, error: null },
      ),
  };
  return { client: client as never, state };
}
test("IndexNow avisa una sola vez y reintenta si falla", async () => {
  expect(readFileSync(`public/${INDEXNOW_KEY}.txt`, "utf8")).toBe(INDEXNOW_KEY);
  const calls: { urlList: string[] }[] = [];
  let status = 500;
  const send = (async (_: string, init: RequestInit) => {
    calls.push(JSON.parse(String(init.body)));
    return new Response(null, { status });
  }) as unknown as typeof fetch;
  const db = fake(["nueva", "vieja"], JSON.stringify(["vieja"]));
  await expect(announceNewArticles(db.client, send)).rejects.toThrow("500");
  expect(db.state.value).toBe(JSON.stringify(["vieja"]));
  status = 202;
  expect(await announceNewArticles(db.client, send)).toBe(1);
  expect(calls[1].urlList).toEqual(["https://deldeporte.com/noticia/nueva"]);
  expect(await announceNewArticles(db.client, send)).toBe(0);
  expect(calls).toHaveLength(2);
  const first = fake(["a"], null);
  expect(await announceNewArticles(first.client, send)).toBeGreaterThan(10);
  expect(calls[2].urlList).toContain("https://deldeporte.com/analytics/laliga");
});
