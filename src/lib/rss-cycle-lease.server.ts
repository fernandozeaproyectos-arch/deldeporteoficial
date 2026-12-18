import type { supabaseAdmin } from "@/integrations/supabase/client.server";

/** Lease privado con propietario; un ciclo antiguo no puede liberar el de otro proceso. */
export async function withRssCycleLease<T>(
  client: typeof supabaseAdmin,
  run: (assertLease: () => Promise<void>) => Promise<T>,
) {
  const owner = crypto.randomUUID();
  const lease = await client.rpc("acquire_owned_rss_cycle", { p_owner: owner });
  if (lease.error)
    return {
      created: [] as string[],
      outcome: "error",
      error: "No se pudo reservar el ciclo RSS. Aplica la migración 0007.",
    };
  if (!lease.data)
    return {
      created: [] as string[],
      outcome: "ciclo en curso",
      error: null,
      skipped: "Hay un ciclo RSS en curso. El panel se actualizará cuando termine.",
    };
  let lost = false;
  let heartbeat: Promise<unknown> | null = null;
  const assertLease = async () => {
    if (lost)
      throw new Error(
        "El ciclo perdió su reserva; no se publicaron más noticias desde este proceso.",
      );
    const renewal = await client.rpc("renew_owned_rss_cycle", { p_owner: owner });
    if (renewal.error) throw new Error("No se pudo comprobar la reserva del publicador.");
    if (!renewal.data) {
      lost = true;
      throw new Error("El ciclo perdió su reserva; otro proceso puede continuar.");
    }
  };
  const timer = setInterval(() => {
    if (heartbeat) return;
    heartbeat = assertLease()
      .catch(() => undefined)
      .finally(() => {
        heartbeat = null;
      });
  }, 60_000);
  try {
    return await run(assertLease);
  } finally {
    clearInterval(timer);
    if (heartbeat) await heartbeat;
    await client.rpc("release_owned_rss_cycle", { p_owner: owner });
  }
}
