import { describe, expect, test } from "bun:test";
import {
  evaluateCandidate,
  sharesLongPhrase,
  reduceCopiedSentences,
} from "@/lib/news-source";
import { repairExcerpt } from "@/lib/excerpt-repair";

const noRedirect = (async () => new Response(null, { status: 200 })) as unknown as typeof fetch;

const BODY =
  "El conjunto azulgrana se impuso con autoridad en el Sánchez-Pizjuán y sumó tres puntos importantes. El técnico destacó el trabajo defensivo durante la segunda parte del encuentro disputado en Sevilla. El plantel no registra bajas para el próximo compromiso liguero de la competición.";

describe("originalidad razonable", () => {
  test("las coincidencias factuales normales no bloquean", () => {
    const fuente = "Real Madrid venció 2-1 al Barcelona en el Santiago Bernabéu con goles de Mbappé.";
    const nota = "Con un doblete de Mbappé, el Real Madrid superó 2-1 al Barcelona en el Santiago Bernabéu.";
    expect(sharesLongPhrase(nota, fuente)).toBe(false);
  });

  test("una frase literal de más de doce palabras sí bloquea", () => {
    const frase =
      "el entrenador explicó que la rotación responde al calendario europeo y al estado físico del plantel titular";
    expect(sharesLongPhrase(`Contexto previo. ${frase} y nada más.`, `Otra cosa. ${frase}.`)).toBe(true);
  });

  test("una copia menor se repara localmente y una sustancial queda en revisión", () => {
    const frase =
      "el entrenador explicó que la rotación responde al calendario europeo y al estado físico del plantel titular";
    const menor = reduceCopiedSentences(`Párrafo propio.\n\n${frase}.`, frase);
    expect(menor.removed).toBe(1);
    expect(menor.substantial).toBe(false);
    expect(menor.content).not.toContain("calendario europeo y al estado físico");

    const grande = reduceCopiedSentences(
      [`${frase}.`, `${frase}.`, `${frase}.`].join("\n\n"),
      frase,
    );
    expect(grande.substantial).toBe(true);
  });
});

describe("entradilla flexible", () => {
  test("una entradilla de 100 caracteres completa se conserva", () => {
    const corta =
      "El Real Madrid confirmó la convocatoria de quince futbolistas para el duelo liguero del sábado.";
    const r = repairExcerpt(corta, BODY);
    expect(r.ok).toBe(true);
    expect(r.excerpt).toBe(corta);
  });

  test("nunca se corta a mitad de palabra", () => {
    const r = repairExcerpt(`${"palabra ".repeat(60)}`, BODY);
    expect(r.excerpt.endsWith("…")).toBe(false);
  });
});

describe("bloqueos graves frente a advertencias", () => {
  test("un titular fuera del rango ideal no bloquea", async () => {
    const r = await evaluateCandidate(
      {
        title: "El Barcelona golea en Sevilla",
        description: BODY,
        link: "https://www.marca.com/futbol/nota.html",
        publishedAt: new Date().toISOString(),
        declaredCategory: "futbol",
      },
      { fetchImpl: noRedirect },
    );
    expect(r.eligible).toBe(true);
  });

  test("un agregador irresoluble sigue bloqueado", async () => {
    const r = await evaluateCandidate(
      {
        title: "El Barcelona confirma la lista de convocados para el duelo de LaLiga en Sevilla",
        description: BODY,
        link: "https://www.bing.com/news/search?q=barcelona",
        publishedAt: new Date().toISOString(),
        declaredCategory: "futbol",
      },
      { fetchImpl: noRedirect },
    );
    expect(r.eligible).toBe(false);
  });

  test("una fuente confiable recién descubierta sin fecha se admite como estimada", async () => {
    const r = await evaluateCandidate(
      {
        title: "El Real Madrid confirma la lista de convocados para el duelo liguero del sábado",
        description: BODY,
        link: "https://www.realmadrid.com/noticias/convocatoria",
        publishedAt: null,
        declaredCategory: "futbol",
      },
      { fetchImpl: noRedirect, trustedSource: true, firstSeenAt: Date.now() },
    );
    expect(r.eligible).toBe(true);
    expect(r.sourceDateConfidence).toBe("estimated");
  });
});
