// Diseño de portada que toca: se turnan en orden (clásica, a sangre, luz, diagonal)
// según cuántas publicaciones lleva la cuenta, para que el feed no sea monótono.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { variantForTurn, type CoverVariant } from "./ig-cover.server";

export async function nextCoverVariant(): Promise<CoverVariant> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tabla sin tipos generados
  const { count } = await (supabaseAdmin as any)
    .from("ig_posts")
    .select("article_id", { count: "exact", head: true })
    .eq("status", "published");
  return variantForTurn(count ?? 0);
}
