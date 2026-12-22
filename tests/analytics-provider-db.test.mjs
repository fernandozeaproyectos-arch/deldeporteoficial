import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";

const db = new PGlite("memory://");
const as = async (role, sql) => {
  await db.exec(`set role ${role}`);
  try { return (await db.query(sql)).rows; } finally { await db.exec("reset role"); }
};
const count = async (role) => Number((await as(role, "select count(*) n from public.football_fixtures"))[0].n);
const add = (id, days, source) => db.exec(`insert into public.football_fixtures(fixture_id, league_id, kickoff_at, source)
  values (${id}, 262, now() + interval '${days} days', ${source ? `'${source}'` : "null"})`);

before(async () => {
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  const dir = "supabase/migrations/";
  await db.exec(readFileSync(dir + readdirSync(dir).find((f) => f.startsWith("20260920030918")), "utf8"));
  const sql = readFileSync("docs/pending-migrations/analytics-2-fase-1.sql", "utf8");
  await db.exec(sql);
  await db.exec(sql); // Applying it twice must be harmless.
  await add(1, -400, "api-sports"); await add(2, -46, null); await add(3, -10, "api-sports");
  await add(4, 2, "espn"); await add(5, 40, "api-sports");
});
after(() => db.close());

test("visitors read only recent and upcoming matches; the server reads everything", async () => {
  assert.equal(await count("anon"), 2);
  assert.equal(await count("authenticated"), 2);
  assert.equal(await count("service_role"), 5);
});
test("visitors cannot write matches, read the control tables or run the purge", async () => {
  await assert.rejects(as("anon", "insert into public.football_fixtures(fixture_id, league_id, kickoff_at) values (9, 262, now())"));
  for (const role of ["anon", "authenticated"]) {
    for (const table of ["data_providers", "data_purges", "analytics_aggregates"])
      await assert.rejects(as(role, `select * from public.${table}`), /permission denied/);
    await assert.rejects(as(role, "select * from public.purge_provider_data('api-sports')"), /permission denied/);
  }
});
test("aggregates cannot carry the matches they came from", async () => {
  const save = (payload) => as("service_role", `insert into public.analytics_aggregates(league_id, season, kind, as_of, method_version, matches, payload)
    values (262, 2026, 'form', current_date, '1', 69, '${JSON.stringify(payload)}')`);
  await assert.rejects(save({ teams: [{ games: [1] }] }), /aggregates_without_matches/);
  await assert.rejects(save([{ a: { fixture_id: 1 } }]), /aggregates_without_matches/);
  await save({ teams: [{ name: "A", points: 2.1 }] });
});
test("the purge refuses an active subscription, counts first, then deletes and leaves proof", async () => {
  const run = (dry) => as("service_role", `select * from public.purge_provider_data('api-sports', ${dry})`);
  assert.equal(Number((await run(true))[0].would_delete), 4);
  assert.equal(await count("service_role"), 5);
  await assert.rejects(run(false), /sigue vigente/);
  await as("service_role", "update public.data_providers set ended_on = current_date where provider = 'api-sports'");
  const [r] = await run(false);
  assert.deepEqual([Number(r.deleted), Number(r.remaining)], [4, 0]);
  assert.equal((await as("service_role", "select (purge_due - ended_on) d from public.data_providers"))[0].d, 30);
  assert.equal(await count("service_role"), 1);
  assert.equal(Number((await as("service_role", "select deleted_rows n from public.data_purges"))[0].n), 4);
  assert.equal((await as("service_role", "select * from public.analytics_aggregates")).length, 1);
});
