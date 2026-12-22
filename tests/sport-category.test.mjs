import test from "node:test";
import assert from "node:assert/strict";
import { confirmFootball } from "../src/lib/sport-category.ts";
import { footballLabel } from "../src/lib/football-region.ts";
import { repairFootballCategories } from "../src/lib/category-repair.server.ts";

const cases = [
  ["Las Guerreras solo tienen futuro", "https://as.com/opinion/las-guerreras-solo-tienen-futuro-f202612-n/", "otros-deportes"],
  ["Liga Nacional: el campeón Gimnasia de CR venció a Olímpico de visitante", "https://www.ole.com.ar/basquet/liga-nacional_0_H.html", "otros-deportes"],
  ["Barça: Paso de gigante (32-33)", "https://www.fcbarcelona.com/es/balonmano/primer-equipo/noticias/1", "otros-deportes"],
  ["Tapia y Coello son inmortales: a la final", "https://as.com/masdeporte/polideportivo/tapia-n/", "otros-deportes"],
  ["Futsal: River eliminó a Boca", "https://www.ole.com.ar/river-plate/futsal_0_A.html", "otros-deportes"],
  ["Nueva ley obliga a plazas comerciales", "https://www.record.com.mx/historia/nueva-ley", "otros-deportes"],
  ["Argentina ya tiene rival en la Copa Davis 2027", "https://www.ole.com.ar/tenis/copadavis_0_A.html", "tenis"],
  ["El director deportivo habló de los dardos a Spinosa", "https://www.ole.com.ar/banfield/civelli_0_A.html", "futbol"],
  ["Así sigue Boca en medio de su maratón de finales", "https://www.ole.com.ar/boca-juniors/boca_0_A.html", "futbol"],
  ["¿Cómo le va a Cruz Azul después de ganar la Final de Ida?", "https://www.record.com.mx/historia/cruz-azul", "futbol"],
  ["Lamine lidera el pase del gol en las grandes Ligas europeas", "https://www.mundodeportivo.com/futbol/fc-barcelona/1/x.html", "futbol"],
  ["Video enviado por la redacción", null, "futbol"],
];
for (const [title, source_url, expected] of cases)
  test(`${title} → ${expected}`, () => assert.equal(confirmFootball({ title, source_url }), expected));

test("football always has a label and other sports never do", () => {
  assert.equal(footballLabel({ title: "Alianza Lima gritó campeón en Perú", source_url: "https://www.ole.com.ar/futbol-internacional/a_0_B.html" }), "internacional");
  assert.equal(footballLabel({ title: "España gana el Europeo", source_url: "https://as.com/masdeporte/balonmano/espana-n/" }), null);
});

test("the archive is reviewed once, only on automated football stories", async () => {
  const rows = [
    { id: "a", title: "Las Guerreras solo tienen futuro", source_url: "https://as.com/opinion/x/", published_at: "2026-12-20" },
    { id: "b", title: "Triunfo del Madrid", source_url: "https://as.com/futbol/primera/x/", published_at: "2026-12-19" },
  ].map((r) => ({ ...r, category: "futbol" }));
  const store = new Map();
  const filters = [];
  const client = { from: (table) => {
    let patch = null, ids = null;
    const q = new Proxy({}, { get: (_, key) => {
      if (key === "maybeSingle") return async () => ({ data: store.has("k") ? { value: store.get("k") } : null, error: null });
      if (key === "upsert") return async (row) => { store.set("k", row.value); return { error: null }; };
      if (key === "then") return (done) => {
        const hit = rows.filter((r) => r.category === "futbol" && (!ids || ids.includes(r.id)));
        if (patch) hit.forEach((r) => Object.assign(r, patch));
        done({ data: hit.map((r) => ({ ...r })), error: null });
      };
      return (...args) => {
        if (key === "update") patch = args[0];
        if (key === "in") ids = args[1];
        if (key === "eq" && table === "articles") filters.push(args.join("="));
        return q;
      };
    } });
    return q;
  } };
  assert.equal(await repairFootballCategories(client, async () => {}), 1);
  assert.deepEqual(rows.map((r) => r.category), ["otros-deportes", "futbol"]);
  assert.ok(filters.includes("is_original=false") && filters.includes("author=Redacción DelDeporte"));
  // An editor moves it back: the review is over and must not undo it.
  rows[0].category = "futbol";
  assert.equal(await repairFootballCategories(client, async () => {}), 0);
  assert.equal(rows[0].category, "futbol");
});
