import type { supabaseAdmin } from "@/integrations/supabase/client.server";
import { confirmFootball } from "./sport-category";

const KEY = "category-repair:football-v1";
const PAGE = 500;
const PAGES_PER_CYCLE = 4;

/**
 * Una sola pasada por las notas automáticas ya publicadas como fútbol: las que no
 * lo son pasan a su deporte o a Más deportes. Avanza de la más reciente a la más
 * antigua y guarda dónde quedó, de modo que cada nota se revisa una vez y una
 * corrección posterior de la redacción nunca se deshace.
 */
export async function repairFootballCategories(client: typeof supabaseAdmin, assertLease: () => Promise<void>) {
  const { data: saved, error: stateError } = await client.from("app_secrets").select("value").eq("key", KEY).maybeSingle();
  if (stateError) throw new Error("No se pudo leer el avance de la revisión de categorías.");
  const state = saved
    ? (JSON.parse(saved.value) as { before: string; done: boolean; moved: number })
    : { before: new Date().toISOString(), done: false, moved: 0 };
  if (state.done) return 0;

  let moved = 0;
  for (let page = 0; page < PAGES_PER_CYCLE && !state.done; page++) {
    const { data, error } = await client.from("articles")
      .select("id, title, excerpt, content, source_url, published_at")
      .eq("category", "futbol").eq("status", "published").eq("is_original", false)
      .eq("author", "Redacción DelDeporte").or("content_origin.is.null,content_origin.eq.automated")
      .lt("published_at", state.before)
      .order("published_at", { ascending: false }).limit(PAGE);
    if (error) throw new Error("No se pudieron leer las notas de fútbol.");
    const rows = data ?? [];
    const targets = new Map<string, string[]>();
    for (const row of rows) {
      const category = confirmFootball(row);
      if (category !== "futbol") targets.set(category, [...(targets.get(category) ?? []), row.id]);
    }
    for (const [category, ids] of targets)
      for (let i = 0; i < ids.length; i += 100) {
        await assertLease();
        const { data: changed, error: failed } = await client.from("articles")
          .update({ category: category as never })
          .in("id", ids.slice(i, i + 100)).eq("category", "futbol").eq("is_original", false).select("id");
        if (failed) throw new Error("No se pudo corregir la categoría.");
        moved += changed?.length ?? 0;
        state.moved += changed?.length ?? 0;
      }
    state.done = rows.length < PAGE;
    if (rows.length) state.before = rows.at(-1)!.published_at;
    const { error: unsaved } = await client.from("app_secrets")
      .upsert({ key: KEY, value: JSON.stringify(state), updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (unsaved) throw new Error("No se pudo guardar el avance de la revisión de categorías.");
  }
  return moved;
}
