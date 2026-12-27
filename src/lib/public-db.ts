import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

let client: SupabaseClient<Database> | undefined;

/**
 * Lecturas públicas (marcadores y posiciones) sin la sesión de quien visita.
 * Con la sesión, una credencial caducada o que tarda en renovarse dejaba estas páginas sin datos.
 */
export function publicDb() {
  client ??= createClient<Database>(
    import.meta.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL!,
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "deldeporte-public" } },
  );
  return client;
}
