import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * Fecha real de la última modificación que afectó al conjunto público:
 * publicación de una nota, actualización de una publicada, o retiro
 * (publicada → revisión/borrador, que también sella updated_at).
 * No usa la hora de la visita: si nada cambió, el valor no cambia.
 */
export async function publicSetLastmod(): Promise<string> {
  const [published, touched] = await Promise.all([
    supabaseAdmin
      .from("articles")
      .select("published_at")
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(1),
    // Sólo cambios editoriales públicos: una migración o una bandera interna
    // no debe mover el lastmod del sitemap.
    supabaseAdmin
      .from("articles")
      .select("content_modified_at")
      .eq("status", "published")
      .not("content_modified_at", "is", null)
      .order("content_modified_at", { ascending: false })
      .limit(1),
  ]);

  const candidates = [
    published.data?.[0]?.published_at as string | undefined,
    (touched.data?.[0] as any)?.content_modified_at as string | undefined,
  ].filter((v): v is string => Boolean(v));

  if (!candidates.length) return new Date(0).toISOString();
  return candidates.reduce((a, b) => (new Date(a) > new Date(b) ? a : b));
}
