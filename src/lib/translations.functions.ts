import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAction } from "./editorial-access";
import { compareTexts, STORY_LANGS, storySlug } from "./translations";

const lang = z.enum(STORY_LANGS);
const optional = (max: number) => z.string().trim().max(max).nullish().transform((x) => x || null);
const text = z.object({
  id: z.string().uuid(), lang,
  title: z.string().trim().min(5).max(300), excerpt: z.string().trim().max(3000).default(""), content: z.string().trim().min(10).max(120_000),
  slug: z.string().trim().max(160).optional(), seo_title: optional(200), seo_description: optional(400), image_caption: optional(500),
}).strict();

export const translatedTitles = createServerFn({ method: "GET" })
  .validator((v: unknown) => z.object({ lang }).strict().parse(v))
  .handler(async ({ data }) => (await import("./translations.server")).storyTitles(data.lang));

export type AdminTranslation = {
  lang: "en" | "pt"; slug: string; title: string; excerpt: string; content: string; seo_title: string | null; seo_description: string | null; image_caption: string | null;
  status: "draft" | "published"; method: string; updated_at: string; stale: boolean;
};
export type AdminStory = { id: string; slug: string; title: string; excerpt: string; content: string; author: string; image_caption: string | null; published_at: string; hash: string; translations: AdminTranslation[] };

const open = async () => ({ db: (await import("@/integrations/supabase/client.server")).supabaseAdmin as any, lib: await import("./translations.server") });

export const translationsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "translations");
    const { db, lib } = await open();
    const [stories, texts] = await Promise.all([
      db.from("articles").select("id,slug,title,excerpt,content,author,image_caption,published_at").eq("status", "published").or(lib.OWN).order("published_at", { ascending: false }).limit(150),
      db.from("article_translations").select("article_id,lang,slug,title,excerpt,content,seo_title,seo_description,image_caption,status,method,source_hash,updated_at").order("updated_at", { ascending: false }).limit(1000),
    ]);
    if (stories.error) throw new Error("No se pudieron cargar las noticias propias");
    // Sin la tabla, el panel explica qué falta en lugar de fallar.
    if (texts.error) return { installed: false as const, stories: [] as AdminStory[] };
    const list: AdminStory[] = await Promise.all((stories.data as any[]).map(async (a) => {
      const hash = await lib.sourceHash(a);
      return { ...a, excerpt: a.excerpt ?? "", content: a.content ?? "", hash, translations: (texts.data as any[]).filter((t) => t.article_id === a.id).map(({ article_id: _, source_hash, ...t }) => ({ ...t, stale: source_hash !== hash })) };
    }));
    return { installed: true as const, stories: list };
  });

async function store(db: any, lib: typeof import("./translations.server"), actor: string, input: z.infer<typeof text>, method: "human" | "claude-code", expected?: string) {
  const { data: a, error } = await db.from("articles").select("id,title,excerpt,content,is_original,content_origin").eq("id", input.id).maybeSingle();
  if (error || !a) throw new Error("La noticia original no existe");
  if (!lib.isOwn(a)) throw new Error("Sólo se traducen noticias propias: ésta parte de un medio externo");
  const hash = await lib.sourceHash(a);
  if (expected && expected !== hash) throw new Error("El original cambió después de preparar esta traducción");
  const { id, lang: code, slug, ...rest } = input;
  const address = storySlug(slug || input.title);
  if (address.length < 5) throw new Error("La dirección necesita al menos cinco letras");
  const { data: prior } = await db.from("article_translations").select("status").eq("article_id", id).eq("lang", code).maybeSingle();
  // Un lote nunca pisa lo que una persona ya publicó.
  if (method === "claude-code" && prior?.status === "published") throw new Error("Ya está publicada: edítala desde el panel");
  // Se publica sola la primera vez; si las cifras, enlaces o formato no cuadran, espera revisión.
  // Lo que alguien retiró sigue retirado.
  const live = method === "claude-code" && !prior && !compareTexts({ title: a.title ?? "", excerpt: a.excerpt ?? "", content: a.content ?? "" }, input).length;
  const { error: failed } = await db.from("article_translations").upsert({ article_id: id, lang: code, slug: address, ...rest, method, source_hash: hash, editor_id: actor, updated_at: new Date().toISOString(), ...(live && { status: "published", published_at: new Date().toISOString() }) }, { onConflict: "article_id,lang" });
  if (failed) throw new Error(failed.code === "23505" ? "Otra noticia ya usa esa dirección en este idioma" : "No se pudo guardar la traducción");
  return live;
}

export const saveTranslation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => text.parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context, "translations");
    const { db, lib } = await open();
    await store(db, lib, context.userId, data, "human");
    return { ok: true };
  });

export const importTranslations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.array(text.extend({ hash: z.string().length(64).optional() })).min(1).max(100).parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context, "translations");
    const { db, lib } = await open();
    const errors: string[] = [];
    let saved = 0, published = 0;
    for (const { hash, ...row } of data) {
      try { if (await store(db, lib, context.userId, row, "claude-code", hash)) published += 1; saved += 1; }
      catch (error) { errors.push(`${row.title.slice(0, 60)} (${row.lang.toUpperCase()}): ${(error as Error).message}`); }
    }
    return { saved, published, errors };
  });

export const publishTranslation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({ id: z.string().uuid(), lang, publish: z.boolean() }).strict().parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context, "translations");
    const { db } = await open();
    const { data: row, error } = await db.from("article_translations")
      .update({ status: data.publish ? "published" : "draft", published_at: data.publish ? new Date().toISOString() : null, editor_id: context.userId, updated_at: new Date().toISOString() })
      .eq("article_id", data.id).eq("lang", data.lang).select("lang").maybeSingle();
    if (error || !row) throw new Error("No se pudo cambiar el estado");
    return { ok: true };
  });
