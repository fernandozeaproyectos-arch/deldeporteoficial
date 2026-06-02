import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { findRealNewsImage } from "./generate-news";

// Mapeo de palabras clave en inglés para buscar fotos reales según el título de la noticia.
function queryFromArticle(title: string, category: string): string {
  const t = title.toLowerCase();
  // PSG / Champions
  if (t.includes("psg") || t.includes("paris saint")) return "Paris Saint Germain Champions League trophy";
  if (t.includes("champions")) return "UEFA Champions League final trophy";
  // Mundial 2026
  if (t.includes("sede") || t.includes("estadio")) return "FIFA World Cup 2026 stadium MetLife";
  if (t.includes("favorit") || t.includes("candidat")) return "FIFA World Cup national team players";
  if (t.includes("mundial 2026") || t.includes("mundial"))
    return "FIFA World Cup 2026 USA Mexico Canada";
  // F1
  if (t.includes("formula") || t.includes("gran premio") || t.includes("f1"))
    return "Formula 1 race car grand prix";
  // fallback por categoría
  switch (category) {
    case "champions":
      return "UEFA Champions League match";
    case "mundial-2026":
      return "FIFA World Cup football match";
    case "formula-1":
      return "Formula 1 race";
    case "historias":
      return "football player celebration";
    default:
      return "football soccer match action";
  }
}

async function refreshAll(onlyGeneric: boolean) {
  const { data: rows, error } = await supabaseAdmin
    .from("articles")
    .select("id, title, category, image_url");
  if (error) return { ok: false, error: error.message };
  const updated: string[] = [];
  for (const r of rows ?? []) {
    if (onlyGeneric && r.image_url && !/unsplash\.com|placehold/i.test(r.image_url)) continue;
    const q = queryFromArticle(r.title, r.category as string);
    const img = await findRealNewsImage(q);
    if (!img) continue;
    const { error: uerr } = await supabaseAdmin
      .from("articles")
      .update({ image_url: img })
      .eq("id", r.id);
    if (!uerr) updated.push(r.id);
  }
  return { ok: true, updated, total: rows?.length ?? 0 };
}

export const Route = createFileRoute("/api/public/hooks/refresh-images")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const onlyGeneric = url.searchParams.get("all") !== "1";
        const result = await refreshAll(onlyGeneric);
        return Response.json(result);
      },
    },
  },
});
