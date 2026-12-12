import type { supabaseAdmin } from "@/integrations/supabase/client.server";
type Client = typeof supabaseAdmin;
type End = { finished_at: string; outcome: string; published: number; error: string | null };
// Only called after acquiring the exclusive database lease. The timestamp records
// reconciliation, not an invented end time for a terminated worker.
export async function reconcileRuns(db: Client, now: number) {
  const result = await db
    .from("news_run_log")
    .update({
      finished_at: new Date(now).toISOString(),
      outcome: "interrumpido",
      failure_kind: "Cierre recuperado tras vencer la reserva",
    })
    .is("finished_at", null)
    .in("outcome", ["running", "publicando"])
    .lt("started_at", new Date(now - 10 * 60_000).toISOString());
  if (result.error) throw Error("No se pudieron conciliar ciclos anteriores");
}
export async function finishRun(
  db: Client,
  id: string,
  summary: End,
  details: () => Record<string, unknown>,
) {
  // Retry only the log, never the publisher. A lost response cannot reopen a run.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const patch = attempt
        ? { ...summary, failure_kind: "Cierre con diagnóstico reducido" }
        : { ...details(), ...summary };
      const result = await db
        .from("news_run_log")
        .update(patch)
        .eq("id", id)
        .is("finished_at", null);
      if (!result.error) return;
    } catch {
      /* Retry the minimal durable summary below. */
    }
  }
  throw Error("No se pudo registrar el cierre RSS");
}
