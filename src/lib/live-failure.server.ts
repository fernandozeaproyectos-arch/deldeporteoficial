import { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function recordFailure(who: string, operation: string, message: string) {
  const reason = /Already live/.test(message)
    ? "Conflicto"
    : /Wrong channel|Invalid live|Invalid simulcast/.test(message)
      ? "Canal"
      : /Cannot extend/.test(message)
        ? "Vigencia"
        : /Forbidden|no rows|permission denied/.test(message)
          ? "Acceso"
          : "Servicio";
  const { error } = await (supabaseAdmin as any)
    .rpc("note_live_failure", { who, operation, reason })
    .abortSignal(AbortSignal.timeout(1500));
  if (error) console.error("[live] registro fallido", operation, reason);
}
