import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";

const db = new PGlite("memory://");
const as = async (role, sql, args) => {
  await db.exec(`set role ${role}`);
  try { return (await db.query(sql, args)).rows; } finally { await db.exec("reset role"); }
};
const srv = (sql, args) => as("service_role", sql, args);
const tables = ["radar_channels", "radar_videos", "radar_stats", "radar_quota", "radar_settings"];
const story = "00000000-0000-4000-8000-000000000001";
const add = (id, title, extra = "") => srv(`insert into public.radar_channels(channel_id,title,uploads,verified_at,status${extra ? "," + extra.split("=")[0] : ""})
  values('UC${id.repeat(22)}','${title}','UU',now(),'active'${extra ? "," + extra.split("=")[1] : ""}) returning id`).then((r) => r[0].id);
let channel;
before(async () => {
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create table public.articles(id uuid primary key, category text, status text); grant select on public.articles to service_role;");
  const sql = readFileSync("docs/pending-migrations/radar-deportivo.sql", "utf8");
  await db.exec(sql);
  await db.exec(sql); // Applying it twice must be harmless.
  await db.exec(`insert into public.articles values('${story}','futbol','published'),('00000000-0000-4000-8000-000000000002','futbol','draft')`);
  channel = await add("a", "Canal");
});
after(() => db.close());

test("visitors and sessions cannot read, write or run anything", async () => {
  for (const role of ["anon", "authenticated"]) {
    for (const t of tables) {
      await assert.rejects(as(role, `select * from public.${t}`), /permission denied/);
      await assert.rejects(as(role, `delete from public.${t}`), /permission denied/);
    }
    for (const call of ["radar_lease(true)", "radar_reserve(1)", "radar_purge()", "radar_count('[]','radar','movil','MX')"])
      await assert.rejects(as(role, `select public.${call}`), /permission denied/);
  }
});
test("it starts switched off, and one run at a time", async () => {
  assert.equal((await srv("select public.radar_lease() ok"))[0].ok, false);
  await srv("update public.radar_settings set enabled=true");
  assert.equal((await srv("select public.radar_lease() ok"))[0].ok, true);
  assert.equal((await srv("select public.radar_lease(true) ok"))[0].ok, false);
});
test("a source cannot work or publish alone until somebody confirms who it is", async () => {
  const sql = (rest) => srv(`insert into public.radar_channels(channel_id,title,uploads,${rest.split("|")[0]}) values('UC${"z".repeat(22)}','x','UU',${rest.split("|")[1]})`);
  await assert.rejects(sql("status|'active'"), /radar_channel_identity/);
  await assert.rejects(sql("auto_publish|true"), /radar_channel_identity/);
  await assert.rejects(srv("insert into public.radar_channels(channel_id,title,uploads) values('otro','x','UU')"), /check/);
});
test("the daily cap is never exceeded", async () => {
  await srv("update public.radar_settings set unit_cap=3");
  const got = [];
  for (let i = 0; i < 5; i++) got.push((await srv("select public.radar_reserve(1) ok"))[0].ok);
  assert.deepEqual(got, [true, true, true, false, false]);
  assert.equal((await srv("select units from public.radar_quota"))[0].units, 3);
});
const video = (id, extra = {}) => srv(`insert into public.radar_videos(video_id,channel,title,thumb,published_at,sport,status,fetched_at,featured_until)
  values($1,$2,'t','x',now()-make_interval(days=>$3),'futbol',$4,now()-make_interval(days=>$5),$6)`, [id, channel, extra.age ?? 1, extra.status ?? "published", extra.fetched ?? 0, extra.featured ?? null]);
test("only published cards count, once per event batch, and garbage is ignored", async () => {
  await video("aaaaaaaaaaa"); await video("bbbbbbbbbbb", { status: "pending" });
  const count = (events) => srv("select public.radar_count($1,'radar','movil','MX')", [JSON.stringify(events)]);
  await count([{ item: "aaaaaaaaaaa", click: false }, { item: "aaaaaaaaaaa", click: false }, { item: "aaaaaaaaaaa", click: true }, { item: "bbbbbbbbbbb", click: true }, { item: "inventado00", click: true }, { item: story, click: true }, { item: story.replace(/1$/, "2"), click: true }]);
  await count([{ item: "aaaaaaaaaaa", click: false }]);
  assert.deepEqual(await srv("select item,line,impressions,clicks from public.radar_stats order by line"), [
    { item: story, line: "originals", impressions: 0, clicks: 1 }, { item: "aaaaaaaaaaa", line: "radar", impressions: 2, clicks: 1 }]);
  await assert.rejects(count(Array(61).fill({ item: "aaaaaaaaaaa", click: false })), /invalid/);
  await assert.rejects(count({ a: 1 }), /invalid/);
});
test("nothing from YouTube is kept beyond 29 days without refreshing; settings survive", async () => {
  await video("ccccccccccc", { age: 40 }); await video("ddddddddddd", { fetched: 30 });
  await video("eeeeeeeeeee", { age: 40, featured: new Date(Date.now() + 9e7).toISOString() });
  await srv(`insert into public.radar_stats(day,item,line,channel,sport,surface,device,impressions,clicks) values
    (current_date-40,'ccccccccccc','radar','${channel}','futbol','radar','movil',5,1),(current_date-40,'ddddddddddd','radar','${channel}','futbol','radar','movil',7,2)`);
  const old = await add("b", "Canal viejo", "priority=5");
  await srv(`update public.radar_channels set fetched_at=now()-interval '30 days',thumb='x' where id='${old}'`);
  await srv("select public.radar_purge()"); await srv("select public.radar_purge()");
  assert.deepEqual((await srv("select video_id from public.radar_videos order by 1")).map((r) => r.video_id), ["aaaaaaaaaaa", "bbbbbbbbbbb", "eeeeeeeeeee"]);
  assert.deepEqual(await srv("select item,channel,impressions,clicks from public.radar_stats where day<current_date-29"), [{ item: "", channel: null, impressions: 12, clicks: 3 }]);
  assert.deepEqual(await srv(`select title,thumb,status,priority from public.radar_channels where id='${old}'`), [{ title: "Canal sin actualizar", thumb: null, status: "paused", priority: 5 }]);
});
test("a video that is gone keeps no title or picture", async () => {
  await assert.rejects(srv("update public.radar_videos set available=false where video_id='aaaaaaaaaaa'"), /radar_video_gone/);
  await srv("update public.radar_videos set available=false,title=null,thumb=null where video_id='aaaaaaaaaaa'");
});
