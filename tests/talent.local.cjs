// Only on a new disposable PostgreSQL cluster. No connection strings.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  { Pool } = require("pg");
const port = Number(process.argv[2]);
assert(port > 1024 && port < 65536);
const pool = new Pool({
  host: "127.0.0.1",
  port,
  user: "postgres",
  database: "talent_lab_disposable",
  max: 12,
});
const q = (...args) => pool.query(...args);
const hash = (i) => i.toString(16).padStart(64, "0");
const candidate = {
  name: "Persona Prueba",
  country: "España",
  city: "Madrid",
  phone: "",
  university: "",
  career: "",
  academic: "",
  sports: "",
  availability: "",
  portfolio: "",
  area: "Periodismo",
  modality: "Remota",
  motivation: "Texto de prueba del formulario.",
  origin: "directo",
  consent: true,
};
async function submit(i, client = i, email = i + "@example.org", extra = {}) {
  const c = await pool.connect();
  try {
    await c.query("set role service_role");
    return (
      await c.query("select public.submit_talent_application($1) ok", [
        { ...candidate, email, proof: hash(i), client_hash: hash(client), ...extra },
      ])
    ).rows[0].ok;
  } finally {
    await c.query("reset role");
    c.release();
  }
}
async function run() {
  const sql = fs.readFileSync("drizzle/migrations/0024_talent_program.sql", "utf8");
  assert(
    fs
      .readFileSync("docs/pending-migrations/talent-program.sql", "utf8")
      .includes("begin;\n" + sql + "commit;"),
  );
  await q(
    "create role anon;create role authenticated;create role service_role bypassrls;begin;" +
      sql +
      "commit;",
  );
  for (const role of ["anon", "authenticated"]) {
    const session = await pool.connect();
    await session.query("set role " + role);
    for (const query of [
      "select * from talent_applications",
      "select * from talent_attempts",
      "update talent_applications set notes='x'",
      "insert into talent_applications default values",
      "update talent_settings set enabled=true",
      "select submit_talent_application('{}')",
    ])
      await assert.rejects(session.query(query), { code: "42501" }, query);
    await session.query("reset role");
    session.release();
  }
  assert.equal(await submit(1), false);
  await q("update talent_settings set enabled=true, closes_on=current_date-2");
  assert.equal(await submit(1), false);
  await q("update talent_settings set closes_on=null");
  await assert.rejects(submit(1, 1, undefined, { consent: false }), { code: "23514" });
  assert(await submit(1, 1, "A@example.org"));
  assert.equal(await submit(1, 1), false);
  assert(await submit(2, 1, "a@example.org"));
  assert.equal((await q("select * from talent_applications")).rowCount, 1);
  assert(await submit(3, 1));
  assert.equal(await submit(4, 1), false);
  const results = await Promise.all(Array.from({ length: 75 }, (_, i) => submit(10 + i)));
  assert.equal(results.filter(Boolean).length, 58);
  assert.equal((await q("select * from talent_applications")).rowCount, 60);
  await q(
    "update talent_applications set created_at=now()-interval '2 hours';update talent_attempts set attempted_at=now()-interval '2 hours'",
  );
  assert(await submit(100, 1));
  assert.equal((await q("select * from talent_attempts")).rowCount, 1);
  console.log(
    "PASS talent ACL, closure, consent, duplicate, replay, limits, concurrency and recovery",
  );
}
run()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
