import assert from "node:assert/strict";
import { test } from "node:test";
import { isAwaitingKickoffConfirmation, isFutureFixture, nextScheduledSyncAt } from "../src/lib/football-refresh-policy.ts";

const minute = 60_000;
const start = Date.parse("2026-12-20T16:30:00Z");
const snapshot = (status, kickoff, updated) => ({ status_short: status, kickoff_at: new Date(kickoff).toISOString(), updated_at: new Date(updated).toISOString() });

test("un partido futuro no se confunde con un partido atrasado", () => {
  const f = snapshot("NS", start + 10 * minute, start - 120 * minute);
  assert.equal(isFutureFixture(f, start), true);
  assert.equal(isAwaitingKickoffConfirmation(f, start, 30 * minute), false);
});
test("un NS con horario vencido y datos congelados queda pendiente", () => {
  const f = snapshot("NS", start - minute, start - 120 * minute);
  assert.equal(isFutureFixture(f, start), false);
  assert.equal(isAwaitingKickoffConfirmation(f, start, 30 * minute), true);
});
test("un NS recién actualizado respeta la gracia de arranque", () => {
  const f = snapshot("NS", start - minute, start);
  assert.equal(isAwaitingKickoffConfirmation(f, start, 30 * minute), false);
});
test("un NS vencido fuera de gracia queda pendiente incluso si es reciente", () => {
  assert.equal(isAwaitingKickoffConfirmation(snapshot("NS", start - 31 * minute, start), start, 30 * minute), true);
});
test("un suspendido o finalizado no aparece entre los próximos", () => {
  for (const status of ["FT", "CANC", "PST", "INT", "SUSP"]) assert.equal(isFutureFixture(snapshot(status, start + minute, start), start), false);
});
test("un cron que acaba dos segundos después permite el siguiente ciclo sin saltárselo", () => {
  assert.equal(nextScheduledSyncAt(start + 2000, 5, start + 4000), start + 5 * minute);
});
test("respeta el Retry-After del proveedor incluso si supera el ciclo normal", () => {
  assert.equal(nextScheduledSyncAt(start, 5, start + 1000, "900"), start + 901_000);
  assert.equal(nextScheduledSyncAt(start, 5, start, new Date(start + 10 * minute).toUTCString()), start + 10 * minute);
});
test("ignora un Retry-After inválido y nunca programa un instante pasado", () => {
  assert.equal(nextScheduledSyncAt(start, 5, start + 9 * minute, "invalid"), start + 9 * minute);
});
