import { expect, test } from "bun:test";
import { rssRunDiagnostics, serializeRssRun } from "../src/lib/rss-run-diagnostics";
import { rssReviewDisposition } from "../src/lib/rss-review-state";
import { CandidateLedger } from "../src/lib/news-source";

test("el panel muestra motivos concretos y no la cabecera counts del JSON", () => {
  const detail = JSON.stringify({
    counts: { pending_review: 2 },
    candidates: [
      { title: "A", outcome: "pending_review", reasons: ["La entradilla está incompleta."] },
      { title: "B", outcome: "pending_review", reasons: ["La entradilla está incompleta."] },
    ],
    reasons: ["resumen del ciclo"],
  });
  const parsed = rssRunDiagnostics(detail);
  expect(parsed.topReasons).toEqual(["La entradilla está incompleta. (2)"]);
  expect(parsed.topReasons.join()).not.toContain('"counts"');
});
test("un registro antiguo truncado conserva los motivos de cada borrador", () => {
  const parsed = rssRunDiagnostics('{"counts":', [
    {
      candidate: "Artículo A",
      status: "pending_post_ai",
      reasons: ["Cita textual sin atribución."],
    },
  ]);
  expect(parsed.invalidDetail).toBe(true);
  expect(parsed.topReasons).toEqual(["Cita textual sin atribución. (1)"]);
  expect(rssRunDiagnostics("sin candidatos | fuente sin fecha").topReasons).toEqual([
    "sin candidatos (1)",
    "fuente sin fecha (1)",
  ]);
});
test("no duplica la misma causa al aparecer en detalle y borradores", () => {
  const candidate = {
    title: "Título original",
    outcome: "pending_review",
    reasons: ["Falta contexto."],
  };
  expect(
    rssRunDiagnostics({ candidates: [candidate] }, [
      { candidate: candidate.title, status: "pending_review", reasons: candidate.reasons },
    ]).topReasons,
  ).toEqual(["Falta contexto. (1)"]);
});
test("la bitácora grande sigue siendo JSON válido y conserva los motivos editoriales", () => {
  const ledger = new CandidateLedger();
  for (let n = 0; n < 180; n++)
    ledger.record(`Candidato ${n}`, "rejected_source", ["Fuente no disponible.".repeat(40)]);
  ledger.record("Nota revisable", "pending_review", ["La cita textual excede 25 palabras."]);
  const text = ledger.summary({
    engine: "rss-deterministic",
    sources: Array.from({ length: 100 }, () => ({ error: "x".repeat(1000) })),
  });
  expect(text.length).toBeLessThanOrEqual(20000);
  const data = JSON.parse(text);
  expect(data.counts.pending_review).toBe(1);
  expect(data.candidatesTotal).toBe(181);
  expect(data.truncated).toBe(true);
  expect(data.candidates.some((row: { title: string }) => row.title === "Nota revisable")).toBe(
    true,
  );
  expect(rssRunDiagnostics(text).topReasons).toContain("La cita textual excede 25 palabras. (1)");
  // Full drafts remain stored independently; the summary never becomes an invalid JSON prefix.
  expect(
    serializeRssRun({ pending_review: 1 }, [
      { title: "Nota", outcome: "pending_review", reasons: ["Contexto insuficiente."] },
    ]),
  ).toContain("Contexto insuficiente");
});
test("una revisión propia se puede reevaluar, una publicación o un borrador de otro autor no", () => {
  const row = {
    id: "id-1",
    slug: "nota",
    status: "review",
    author: "Redacción DelDeporte",
    updated_at: "2026-11-07T18:00:00Z",
  };
  expect(rssReviewDisposition([row])).toMatchObject({
    blocked: false,
    review: { id: row.id, updated_at: row.updated_at },
  });
  expect(rssReviewDisposition([{ ...row, status: "published" }]).blocked).toBe(true);
  expect(rssReviewDisposition([{ ...row, author: "Editora" }]).blocked).toBe(true);
  expect(rssReviewDisposition([row, { ...row, id: "id-2", status: "archived" }]).blocked).toBe(
    true,
  );
  expect(rssReviewDisposition([])).toEqual({ blocked: false, review: null });
});

test("un nombre de club compartido no provoca fechas caducadas de otro partido", async () => {
  const { bothFixtureTeamsMentioned, nearestEditorialFixture } =
    await import("../src/lib/rss-fixture-context");
  expect(
    bothFixtureTeamsMentioned("Real Madrid anuncia convocatoria", "Real Madrid", "Real Sociedad"),
  ).toBe(false);
  expect(
    bothFixtureTeamsMentioned("Real Madrid vence a Real Sociedad", "Real Madrid", "Real Sociedad"),
  ).toBe(true);
  expect(
    bothFixtureTeamsMentioned(
      "Manchester United presenta refuerzo",
      "Manchester United",
      "Manchester City",
    ),
  ).toBe(false);
  const now = Date.parse("2026-11-07T18:00:00Z");
  const fixture = {
    home_team_name: "Real Madrid",
    away_team_name: "Real Sociedad",
    status_short: "FT",
    kickoff_at: new Date(now - 3600_000).toISOString(),
  };
  const old = { ...fixture, kickoff_at: new Date(now - 5 * 86400_000).toISOString() };
  expect(
    nearestEditorialFixture("Real Madrid vence a Real Sociedad", [old, fixture], "resultado", now)
      ?.kickoff_at,
  ).toBe(fixture.kickoff_at);
  expect(
    nearestEditorialFixture(
      "Real Madrid prepara su convocatoria",
      [old, fixture],
      "resultado",
      now,
    ),
  ).toBeNull();
});
