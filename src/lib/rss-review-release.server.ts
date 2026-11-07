import type { supabaseAdmin } from "@/integrations/supabase/client.server";

/** Explicit editorial override. Retain text, source dates and review warnings. */
export async function releaseTodaysRssReviews(
  client: typeof supabaseAdmin,
  assertLease: () => Promise<void>,
  onReleased: (slugs: string[]) => Promise<void>,
  now = new Date(),
) {
  // Bogotá (UTC-5), the editorial owner's current day.
  const local = new Date(now.getTime() - 5 * 3600_000);
  local.setUTCHours(0, 0, 0, 0);
  const since = new Date(local.getTime() + 5 * 3600_000).toISOString();
  const until = now.toISOString();
  let total = 0;
  while (true) {
    const { data: pending, error: readError } = await client
      .from("articles")
      .select("id")
      .eq("status", "review")
      .eq("author", "Redacción DelDeporte")
      .gte("created_at", since)
      .lte("created_at", until)
      .order("id", { ascending: true })
      .limit(200);
    if (readError) throw new Error(`No se pudo leer la cola editorial: ${readError.message}`);
    if (!pending?.length) return total;
    await assertLease();
    const { data: published, error } = await client
      .from("articles")
      .update({ status: "published", published_at: until, updated_at: until })
      .in(
        "id",
        pending.map((row) => row.id),
      )
      .eq("status", "review")
      .eq("author", "Redacción DelDeporte")
      .select("slug");
    if (error) throw new Error(`No se pudo liberar la cola editorial: ${error.message}`);
    const slugs = (published ?? []).map((row) => row.slug);
    if (!slugs.length)
      throw new Error("La cola cambió durante la publicación; vuelve a ejecutar el ciclo.");
    total += slugs.length;
    await onReleased(slugs);
  }
}
