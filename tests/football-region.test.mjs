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

test("Arabia Saudita has its own label; Uruguay and Portugal no longer do", () => {
  const label = (title, excerpt = "") => classifyFootball({ title, excerpt });
  assert.equal(footballRegion("uruguay"), null);
  assert.equal(footballRegion("portugal"), null);
  assert.equal(footballRegion("arabia-saudita")?.name, "Arabia Saudita");
  assert.equal(label("Así fue el gol 989 de Cristiano Ronaldo en el triunfo del Al-Nassr"), "arabia-saudita");
  assert.equal(label("Cristiano Ronaldo vuelve a marcar y se acerca a los mil goles"), "arabia-saudita");
  assert.equal(label("Julián Quiñones, líder de goleo de la liga saudí"), "arabia-saudita");
  assert.equal(label("Julián Quiñones, convocado a la Selección Mexicana"), "mexico");
  assert.equal(label("Cristiano Ronaldo marca un gol con Portugal"), null);
  assert.equal(label("Federación Portuguesa abre expediente disciplinario a Cristiano Ronaldo por abandono de selección"), null);
  assert.equal(label("Alemania despierta ante Países Bajos", "En otro partido ganó Portugal"), "alemania");
  assert.equal(label("Vinicius iguala un récord de Cristiano Ronaldo en el Real Madrid"), "espana");
  assert.equal(label("Peñarol le ganó el clásico a Nacional de Montevideo"), null);
});

test("Colombia has no label and its stories are international", () => {
  assert.equal(footballRegion("colombia"), null);
  assert.equal(classifyFootball({ title: "Atlético Nacional ganó la Liga BetPlay" }), null);
});

describe("Racing de Santander frente a Racing Club", () => {
  it("una nota de El Sardinero o Santander es de España aunque solo diga «Racing»", async () => {
    const { classifyFootball } = await import("../src/lib/football-region");
    expect(classifyFootball({ title: "El niño Thiaguito Pitarch pone rumbo a El Sardinero: bienvenida oficial y buenos deseos en el Racing", excerpt: "" })).toBe("espana");
    expect(classifyFootball({ title: "El Racing gana en Santander y sueña con el ascenso", excerpt: "" })).toBe("espana");
    expect(classifyFootball({ title: "Racing le ganó a Independiente en Avellaneda", excerpt: "" })).toBe("argentina");
  });
});
