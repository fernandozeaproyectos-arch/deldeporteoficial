import test from "node:test";
import assert from "node:assert/strict";
import { FOOTBALL_REGIONS, classifyFootball, footballRegion } from "../src/lib/football-region.ts";

const cases = [
  ["Triunfo fácil del Real Madrid ante Osasuna", "espana"],
  ["Revolución en la Liga MX: Cruz Azul, cuarto bicampeón", "mexico"],
  ["Arsenal volvió al triunfo y le sacó seis de ventaja al City en la Premier", "inglaterra"],
  ["Barcelona vs. Manchester City, por la Champions League: hora y formaciones", "champions"],
  ["España buscará la clasificación para la Eurocopa 2028", "uefa"],
  ["Independiente Rivadavia enfrentará a The Strongest en la Libertadores", "libertadores"],
  ["México jugará un amistoso ante Colombia en Dallas", "amistoso"],
  ["El Racing de Santander golea al Oviedo", "espana"],
  ["Racing venció a Boca en los penales", "argentina"],
  ["América de Cali es campeón", "colombia"],
  ["Inter Miami golea con Messi", "estados-unidos"],
  ["Inter de Porto Alegre, al borde del descenso", "brasil"],
  ["Bayern Munich sufre su primera derrota en Bundesliga", "alemania"],
  // No label is better than a wrong one.
  ["Alianza Lima le ganó a Universitario y gritó campeón en Perú", null],
  ["Partidos de hoy, domingo 13 de diciembre: River, Barcelona y más", null],
  ["Noruega - España en directo: Europeo de balonmano femenino", null],
  ["Los Pumas: cambios obligados del rugby para enfrentar a Escocia", null],
  ["El 9 se quedó con la boca abierta", null],
  ["", null],
];
for (const [title, expected] of cases)
  test(`${title || "vacío"} → ${expected}`, () => assert.equal(classifyFootball({ title }), expected));

test("the section of the source decides when the text does not", () => {
  const title = "El técnico confirmó el once";
  assert.equal(classifyFootball({ title }), null);
  assert.equal(classifyFootball({ title, source_url: "https://www.tudn.com/futbol/liga-mx/once" }), "mexico");
  assert.equal(classifyFootball({ title, source_url: "https://www.ole.com.ar/river-plate/once.html" }), "argentina");
  assert.equal(classifyFootball({ title, source_url: "no es una url" }), null);
});
test("friendlies, Concacaf and other sports are read in context", () => {
  const label = (title, excerpt, source_url) => classifyFootball({ title, excerpt, source_url });
  assert.equal(label("La Selección femenina venció a Uruguay", "Ganó 2-1 en el segundo amistoso"), "amistoso");
  assert.equal(label("Inquietud en el Barça con Raphinha", "Se lesionó en un amistoso con Brasil"), "espana");
  assert.equal(label("Estados Unidos golea a Haití en la Nations League"), "estados-unidos");
  assert.equal(label("Toluca vs. Palmeiras por la Copa Intercontinental"), null);
  assert.equal(label("River eliminó a Boca, pero no en fútbol", "", "https://www.ole.com.ar/voley/river-boca.html"), null);
});
test("labels are unique and unknown ones are rejected", () => {
  assert.equal(new Set(FOOTBALL_REGIONS.map((r) => r.slug)).size, FOOTBALL_REGIONS.length);
  assert.equal(footballRegion("mexico").name, "México");
  for (const bad of ["constructor", "", null, 3, "MEXICO"]) assert.equal(footballRegion(bad), null);
});
