import { describe, expect, test } from "bun:test";
import {
  resolveOriginalSourceUrl,
  normalizeCanonical,
  evaluateCandidate,
  normalizeCategory,
  validateAiDraft,
  canUseAiCall,
  CandidateLedger,
} from "@/lib/news-source";

/** Fetch simulado: las pruebas nunca tocan la red ni la IA. */
const redirectTo = (target: string) =>
  (async () =>
    new Response(null, { status: 302, headers: { location: target } })) as unknown as typeof fetch;
const noRedirect = (async () => new Response(null, { status: 200 })) as unknown as typeof fetch;

const LONG_BODY =
  "El conjunto azulgrana se impuso con autoridad en el Sánchez-Pizjuán y sumó tres puntos que lo mantienen en la pelea por el liderato de la competición española. El técnico destacó el trabajo defensivo del equipo durante la segunda parte y confirmó que el plantel no registra bajas de última hora para el siguiente compromiso liguero.";

describe("resolución de la fuente original", () => {
  test("una URL de agregador se resuelve a su fuente original", async () => {
    const r = await resolveOriginalSourceUrl(
      "https://www.bing.com/news/apiclick.aspx?url=https%3A%2F%2Fwww.marca.com%2Ffutbol%2Fnota.html&cvid=1",
      { fetchImpl: noRedirect },
    );
    expect(r.ok).toBe(true);
    expect(r.domain).toBe("marca.com");
    expect(r.mediaName).toBe("Marca");
  });

  test("resuelve una sola redirección segura", async () => {
    const r = await resolveOriginalSourceUrl("https://news.google.com/rss/articles/abc", {
      fetchImpl: redirectTo("https://www.record.com.mx/futbol/nota"),
    });
    expect(r.ok).toBe(true);
    expect(r.canonical).toBe("https://record.com.mx/futbol/nota");
  });

  test("un agregador irresoluble se rechaza antes de la IA", async () => {
    const r = await resolveOriginalSourceUrl("https://www.bing.com/news/search?q=liga+mx", {
      fetchImpl: noRedirect,
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("agregador");
  });

  test("la canónica ignora parámetros de seguimiento", () => {
    expect(normalizeCanonical("https://www.as.com/nota/?utm_source=x&id=3#top")).toBe(
      "https://as.com/nota?id=3",
    );
  });
});

describe("fuentes oficiales prioritarias", () => {
  const base = {
    description: LONG_BODY,
    publishedAt: new Date().toISOString(),
    declaredCategory: "futbol",
  };

  test("un candidato oficial del América supera la validación de fuente", async () => {
    const r = await evaluateCandidate(
      {
        ...base,
        title: "Club América confirma la convocatoria para el próximo partido de Liga MX",
        link: "https://www.clubamerica.com.mx/noticias/convocatoria-jornada",
      },
      { fetchImpl: noRedirect },
    );
    expect(r.resolvedSource.official).toBe(true);
    expect(r.eligible).toBe(true);
    expect(r.priorityScore).toBeGreaterThanOrEqual(30);
  });

  test("un candidato oficial de Chivas supera la validación", async () => {
    const r = await evaluateCandidate(
      {
        ...base,
        title: "Chivas informa el parte médico de su plantel antes del duelo de Liga MX",
        link: "https://www.chivasdecorazon.com.mx/es/noticias/parte-medico",
      },
      { fetchImpl: noRedirect },
    );
    expect(r.resolvedSource.official).toBe(true);
    expect(r.eligible).toBe(true);
  });
});

describe("categoría determinista", () => {
  test("Sevilla–Barcelona se clasifica como fútbol", () => {
    const d = normalizeCategory("Sevilla - Barcelona: resumen y goles del partido de LaLiga", "motogp");
    expect(d.category).toBe("futbol");
    expect(d.confident).toBe(true);
  });

  test("Hormiga González y Mateo Chávez se clasifican como fútbol", () => {
    const d = normalizeCategory(
      "Actividad para la Hormiga González y Mateo Chávez en el Viejo Continente",
      "nfl",
    );
    expect(d.category).toBe("futbol");
  });

  test("una nota política sobre Trump no queda como NBA", () => {
    const d = normalizeCategory(
      "Donald Trump vuelve a intervenir en la organización del Mundial 2026",
      "nba",
    );
    expect(d.category).not.toBe("nba");
  });
});

describe("rechazos previos a la IA", () => {
  const base = {
    link: "https://www.marca.com/futbol/nota.html",
    publishedAt: new Date().toISOString(),
    declaredCategory: "futbol",
  };

  test("un titular incompleto no bloquea: queda anotado como advertencia", async () => {
    const r = await evaluateCandidate(
      { ...base, title: "Sevilla - Barcelona: resumen, goles y", description: LONG_BODY },
      { fetchImpl: noRedirect },
    );
    expect(r.eligible).toBe(true);
    expect((r.warnings ?? []).join(" ")).toContain("titular");
  });

  test("una entradilla truncada no bloquea: se repara o va a revisión", async () => {
    const r = await evaluateCandidate(
      {
        ...base,
        title: "El Barcelona confirma la lista de convocados para el duelo de LaLiga en Sevilla",
        description: `${LONG_BODY.slice(0, 240)}...`,
      },
      { fetchImpl: noRedirect },
    );
    expect(r.eligible).toBe(true);
    expect((r.warnings ?? []).join(" ")).toContain("entradilla");
  });

  test("un duplicado por canónica se detecta sin IA", async () => {
    const r = await evaluateCandidate(
      {
        ...base,
        title: "El Barcelona confirma la lista de convocados para el duelo de LaLiga en Sevilla",
        description: LONG_BODY,
      },
      {
        fetchImpl: noRedirect,
        knownCanonicals: new Set(["https://marca.com/futbol/nota.html"]),
      },
    );
    expect(r.eligible).toBe(false);
    expect(r.reasons.join(" ")).toContain("duplicado");
  });
});

describe("validación posterior a la IA", () => {
  const goodExcerpt =
    "El conjunto azulgrana sumó tres puntos en el Sánchez-Pizjuán y se mantiene en la pelea por el liderato de la competición española tras un duelo exigente.";

  test("un titular generado en inglés se rechaza", () => {
    const reasons = validateAiDraft({
      title: "Alexander Zverev defeats Khachanov in straight sets at the tournament",
      excerpt: goodExcerpt,
      content: LONG_BODY,
    });
    expect(reasons.join(" ")).toContain("inglés");
  });

  test("un elemento malformado no elimina a los otros dos del lote", () => {
    const batch = [
      { title: "El Barcelona confirma la lista de convocados para el duelo de LaLiga", excerpt: goodExcerpt, content: LONG_BODY },
      null,
      { title: "Chivas presenta su parte médico antes del siguiente compromiso de Liga MX", excerpt: goodExcerpt, content: LONG_BODY },
    ];
    const results = batch.map((d) => validateAiDraft(d as any));
    expect(results[1]!.length).toBeGreaterThan(0);
    expect(results[0]).toEqual([]);
    expect(results[2]).toEqual([]);
  });
});

describe("control de llamadas de IA", () => {
  test("las llamadas 7 y 8 quedan reservadas a temas prioritarios", () => {
    expect(canUseAiCall(5, false).allowed).toBe(true);
    expect(canUseAiCall(6, false).allowed).toBe(false);
    expect(canUseAiCall(6, false).reason).toBe("skipped_reserved_call");
    expect(canUseAiCall(6, true).allowed).toBe(true);
    expect(canUseAiCall(7, true).allowed).toBe(true);
  });

  test("se respeta el tope diario", () => {
    expect(canUseAiCall(8, true).allowed).toBe(false);
    expect(canUseAiCall(8, true).reason).toBe("skipped_daily_cap");
  });
});

describe("bitácora de candidatos", () => {
  test("registra el destino de todos los candidatos del lote", () => {
    const ledger = new CandidateLedger();
    ledger.record("Nota A", "sent_to_ai");
    ledger.record("Nota B", "rejected_pre_ai", ["titular truncado"]);
    ledger.record("Nota C", "duplicate", ["duplicado por URL canónica"]);
    ledger.update("Nota A", "published");
    const counts = ledger.counts();
    expect(counts.published).toBe(1);
    expect(counts.rejected_pre_ai).toBe(1);
    expect(counts.duplicate).toBe(1);
    expect(ledger.entries).toHaveLength(3);
    expect(JSON.parse(ledger.summary()).candidates).toHaveLength(3);
  });
});
