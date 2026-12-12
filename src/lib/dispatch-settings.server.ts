import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sizeLimits } from "./dispatch-media";
export async function currentLimits() {
  const { data, error } = await (supabaseAdmin as any)
    .from("dispatch_limits")
    .select("mb,seconds")
    .single();
  if (error || !data) throw Error("No se pudieron consultar los límites");
  return sizeLimits(data.mb, data.seconds);
}
