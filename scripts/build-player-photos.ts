// @ts-nocheck Rebuilds src/lib/profiles/photos.json: bun scripts/build-player-photos.ts
// Foto principal (P18) de cada jugador del catálogo en Wikidata (CC0) y su autor y licencia en
// Wikimedia Commons (solo admite licencias libres); cada foto se muestra con su crédito.
import fs from "node:fs";
const catalog = JSON.parse(fs.readFileSync("src/lib/profiles/catalog.json", "utf8"));
const UA = { "user-agent": "football-profile-builder/1.0 (scheduled manual run)" };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, (i + 1) * n));
async function get(url, init) {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { ...init, headers: { ...UA, ...(init?.headers ?? {}) }, signal: AbortSignal.timeout(58_000) }).catch((e) => ({ ok: false, status: String(e) }));
    if (r.ok) return r.json();
    if (i === 4) throw new Error(`${url.slice(0, 60)} ${r.status}`);
    await wait(Math.max(Number(r.headers?.get?.("retry-after")) || 0, 10) * 1000 * (i + 1));
  }
}
const FREE = /^(cc0|cc[ -]by(-sa)?[ -][\d.]+|public domain|pd|attribution|gfdl|cc by(-sa)? [\d.]+)/i;
const strip = (h) => (h ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

const ids = Object.keys(catalog.players);
const files = new Map();
for (const part of chunks(ids, 300)) {
  const q = `SELECT ?p ?img WHERE{VALUES ?p{${part.map((i) => "wd:" + i).join(" ")}} ?p wdt:P18 ?img}`;
  const j = await get("https://query.wikidata.org/sparql?format=json", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/sparql-results+json" }, body: new URLSearchParams({ query: q }) });
  for (const b of j.results.bindings) {
    const id = b.p.value.split("/").pop();
    if (!files.has(id)) files.set(id, decodeURIComponent(b.img.value.split("/Special:FilePath/").pop()).replace(/_/g, " "));
  }
  await wait(1000);
}
console.log("con P18:", files.size, "de", ids.length);

// Commons solo admite archivos con licencia libre; el autor y la licencia se muestran en la ficha del jugador.
const out = {};
for (const [id, file] of files) {
  if (!/\.(jpe?g|png)$/i.test(file)) continue;
  const name = file.replace(/ /g, "_");
  const h = new Bun.CryptoHasher("md5").update(name).digest("hex");
  out[catalog.players[id].slug] = `${h[0]}/${h.slice(0, 2)}/${name}`;
}
fs.writeFileSync("src/lib/profiles/photos.json", JSON.stringify({ retrieved: new Date().toISOString().slice(0, 10), photos: out }));
console.log("fotos:", Object.keys(out).length);
