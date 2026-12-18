// PostgreSQL desechable en loopback, sin credenciales ni cron. Requiere pg en el laboratorio.
const { Client } = require("pg");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const config = {host:"127.0.0.1", port:Number(process.argv[2]), user:"postgres", database:"rss_lab_disposable"};
assert(config.port > 1024 && config.port < 65536);
const a = new Client(config), b = new Client(config);
async function run() {
  await Promise.all([a.connect(),b.connect()]);
  const sql = fs.readFileSync("drizzle/migrations/0007_rss_unlimited_publication.sql","utf8");
  const definitions = sql.slice(sql.indexOf("CREATE OR REPLACE FUNCTION public.acquire_owned"),sql.indexOf("REVOKE ALL ON FUNCTION public.acquire_owned"));
  assert(!/cron|http|execute|\bnet\./i.test(definitions));
  await a.query("CREATE TABLE public.app_secrets(key text PRIMARY KEY,value text,expires_at timestamptz,updated_at timestamptz)");
  await a.query(definitions);
  const rpc = async (client, action, owner) =>
    (await client.query(`select public.${action}_owned_rss_cycle($1) as ok`,[owner])).rows[0].ok;
  const result = await Promise.all([rpc(a,"acquire","a"),rpc(b,"acquire","b")]);
  assert.equal(result.filter(Boolean).length,1);
  const [first,next] = result[0] ? ["a","b"] : ["b","a"];
  assert(await rpc(a,"renew",first));
  assert(!await rpc(b,"renew",next));
  assert(!await rpc(b,"release",next));
  await a.query("update public.app_secrets set expires_at=now()-interval '1 second' where key='rss_cycle_lease'");
  assert(!await rpc(a,"renew",first));
  assert(await rpc(b,"acquire",next));
  assert(!await rpc(a,"release",first));
  assert(await rpc(b,"release",next));
  assert(await rpc(a,"acquire",first));
  console.log("PASS exclusión, renovación, expiración, recuperación y liberación");
}
run().catch(error=>{ console.error(error.code || error.name); process.exitCode=1; })
  .finally(()=>Promise.all([a.end(),b.end()]));
