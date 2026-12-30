import { DEFAULT_AUTHOR, EDITOR_AUTHOR, sameAuthor } from "./article-authors";
import { namedPeople, searchFilter, searchTerm } from "./article-search";
import { CATEGORIES } from "./categories";
import { mergeHomeFeed } from "./home-feed";
import { createServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import type { CategorySlug } from "./categories";
import { footballLabel, footballRegion } from "./football-region";
import { sectionCategories } from "./public-sections";
import { FOOTBALL_PAGE_SIZE, SPORTS_CATEGORY_PAGE_SIZE, sportsPageWindow } from "./sports-category-pagination";
import {
  ARTICLE_CARD_FIELDS,
  PUBLIC_ARTICLE_FIELDS,
  sanitizeArticleRow,
} from "./article-projection";

export { PUBLIC_ARTICLE_FIELDS } from "./article-projection";
export type ArticleType =
  | "noticia" | "breaking" | "live" | "cronica" | "analisis" | "entrevista" | "reportaje" | "opinion"
  | "resultado" | "galeria" | "video" | "podcast" | "columna";

export interface GalleryImage { url: string; caption?: string; credit?: string }
export interface LiveUpdate { time: string; title?: string; body: string; important?: boolean }

export interface ArticleRow {
  automated?:boolean;
  /** Traducciones publicadas de esta nota. */
  seo_title?: string | null;
  seo_description?: string | null;
  versions?: import("./translations").StoryVersions;
  byline?: {slug:string;portrait:string;portrait_y:number|null} | null;
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: CategorySlug;
  image_url: string | null;
  image_status?: string | null;
  author: string;
  is_original?: boolean;
  featured: boolean;
  published_at: string;
  updated_at?: string | null;
  source?: string | null;
  source_url?: string | null;
  cover_fit?: string | null;
  article_type?: ArticleType | null;
  gallery_images?: GalleryImage[] | null;
  video_url?: string | null;
  video_provider?: string | null;
  podcast_audio_url?: string | null;
  podcast_duration?: number | null;
  is_live?: boolean | null;
  live_updates?: LiveUpdate[] | null;
  reading_time?: number | null;
  /** Recuperación de archivo: hechos antiguos publicados ahora. */
  is_archive_recovery?: boolean | null;
  /** Fecha real de los hechos recuperados. */
  archive_event_date?: string | null;
  /** Fecha de publicación de la fuente original. */
  source_published_at?: string | null;
  /** Tema de la selección Historias; null o ausente = no seleccionada. */
  story_theme?: string | null;
  /** Etiqueta de país o competición deducida en el servidor; sólo en fútbol. */
  region?: string | null;
}

const sanitizeRow = (row: any): ArticleRow => sanitizeArticleRow(row) as ArticleRow;

export const getPublicContentAvailability = createServerFn({ method: "GET" }).handler(async () => {
  const types = ["galeria", "video", "podcast"] as const;
  const counts = await Promise.all(types.map(async (type) => {
    const { count } = await supabase
      .from("articles")
      .select("id", { count: "exact", head: true })
      .eq("status", "published").lte("published_at",new Date().toISOString())
      .eq("article_type", type as never);
    return [type, (count ?? 0) > 0] as const;
  }));
  return Object.fromEntries(counts) as Record<(typeof types)[number], boolean>;
});

export const listArticles = createServerFn({ method: "GET" })
  .inputValidator((d: { category?: CategorySlug; limit?: number; maxAgeDays?: number }) => d)
  .handler(async ({ data }) => {
    let q = supabase
      .from("articles")
      .select(PUBLIC_ARTICLE_FIELDS)
      .eq("status", "published").lte("published_at",new Date().toISOString())
      .order("published_at", { ascending: false })
      .limit(data.limit ?? 30);
    if (data.category) q = q.in("category", sectionCategories(data.category) as never);
    if (data.maxAgeDays) {
      q = q.gte("published_at", new Date(Date.now() - data.maxAgeDays * 86_400_000).toISOString());
    }
    const { data: rows, error } = await q;
    if (error) {
      console.error("listArticles error", error);
      return { articles: [] as ArticleRow[] };
    }
    return { articles: (rows ?? []).map(sanitizeRow) };
  });

export const getArticleBySlug = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string; lang?: "en" | "pt" }) => d)
  .handler(async ({ data }) => {
    const code = data.lang === "en" || data.lang === "pt" ? data.lang : null;
    const translated = code ? await (await import("./translations.server")).storyId(code, data.slug).catch(() => null) : null;
    const { data: row, error } = await supabase
      .from("articles")
      .select(PUBLIC_ARTICLE_FIELDS)
      .eq(translated ? "id" : "slug", translated ?? data.slug)
      .eq("status", "published").lte("published_at",new Date().toISOString())
      .maybeSingle();
    if (error) {
      console.error("getArticleBySlug error", error);
      throw new Error("No se pudo cargar la noticia.");
    }
    const article = row ? sanitizeRow(row) : null;
    if (article && !article.is_original && article.source_url) {
      const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
      const result=await supabaseAdmin.from("articles").select("content_origin").eq("id",article.id).eq("status","published").maybeSingle();
      article.automated=result.data?.content_origin==="automated";
    }
    if (article?.is_original) {
      const { publicByline } = await import("./bureau.server");
      article.byline = await publicByline(article.id).catch(() => null);
    } else if (article?.author && ![DEFAULT_AUTHOR, EDITOR_AUTHOR].some((name) => sameAuthor(name, article.author))) {
      const { publicByline } = await import("./bureau.server");
      article.byline = await publicByline(article.id, article.author).catch(() => null);
    }
    // Sólo las notas propias pueden tener traducciones: las demás no consultan nada.
    if (article && !article.automated) return { article: await (await import("./translations.server")).localize(article, code ?? "es").catch(() => article) };
    return { article };
  });

/** Sólo los campos que usan las tarjetas: la portada no descarga cuerpos. */
const CARD_FIELDS = `${ARTICLE_CARD_FIELDS}, source_url` as const;

/** Tarjeta con su etiqueta de fútbol; la URL de la fuente sólo sirve para deducirla. */
const sanitizeCard = (row: any): ArticleRow => {
  const { source_url, ...card } = row;
  const clean = sanitizeRow(card);
  return row.category === "futbol" ? { ...clean, region: footballLabel({ ...clean, source_url }) } : clean;
};

export const getHomeFeed = createServerFn({ method: "GET" }).handler(async () => {
  // `now` se envía al cliente para que la selección por antigüedad sea idéntica
  // en servidor y navegador (sin desajustes de hidratación).
  const now = new Date().toISOString();
  const query=(category?:CategorySlug)=>{
    let request=supabase.from("articles").select(CARD_FIELDS).eq("status","published").lte("published_at",now)
      .gte("published_at",new Date(Date.parse(now)-14*86_400_000).toISOString())
      .order("published_at",{ascending:false}).order("id",{ascending:false}).limit(category?24:200);
    // Keep a bounded pool of actual cover candidates for each sports mosaic.
    // The global feed remains unchanged for Ahora, recent news and the hero.
    if(category)request=request.eq("category",category).not("image_url","is",null)
      .or("image_status.is.null,image_status.eq.stored");
    return request;
  };
  // Historias: selección editorial aparte, sin límite de antigüedad. Nunca se
  // mezcla con el feed de actualidad (hero, Ahora y mosaicos no la reciben).
  const curated=supabase.from("articles").select(CARD_FIELDS).eq("status","published").lte("published_at",now)
    .not("story_theme","is",null).order("published_at",{ascending:false}).order("id",{ascending:false}).limit(24);
  const [selection,...responses]=await Promise.allSettled([curated,query(),...CATEGORIES.map(category=>query(category.slug))]);
  const batches=responses.map(result=>result.status==="fulfilled"&&!result.value.error?result.value.data??[]:[]);
  const articles=mergeHomeFeed(batches).map(sanitizeCard);
  const stories=(selection.status==="fulfilled"&&!selection.value.error?selection.value.data??[]:[]).map(sanitizeCard);
  return {articles,now,stories};
});

/** Listado de categoría: sólo los campos de las tarjetas (sin cuerpo). */
export const editorArticles = createServerFn({method:"GET"}).handler(async()=>{
 const {data,error}=await supabase.from("articles").select("slug,title").eq("status","published").eq("is_original",false).ilike("author","Steven Cudriz").lte("published_at",new Date().toISOString()).order("published_at",{ascending:false}).limit(12);
 return error?[]:data;
});

export const listArticleCards = createServerFn({ method: "GET" })
  .inputValidator((d: { category?: CategorySlug; limit?: number; page?:number }) => d)
  .handler(async ({ data }) => {
    const page=Number.isInteger(data.page)&&data.page!>0&&data.page!<=10000?data.page!:1;
    const maxSize = data.category && data.page ? SPORTS_CATEGORY_PAGE_SIZE : 60;
    const size=Number.isInteger(data.limit)?Math.min(Math.max(data.limit!,1),maxSize):30;
    const { start, endExclusive } = sportsPageWindow(page, size);
    let q = supabase
      .from("articles")
      .select(CARD_FIELDS, data.category && data.page ? {count:"exact"} : {})
      .eq("status", "published").lte("published_at",new Date().toISOString())
      .order("published_at", { ascending: false })
      .order("id",{ascending:false}).range(start,endExclusive);
    if (data.category) q = q.in("category", sectionCategories(data.category) as never);
    const { data: rows, error, count } = await q;
    if (error) {
      console.error("listArticleCards error", error);
      throw Error("No se pudo cargar el archivo");
    }
    return { pages: count == null ? null : Math.ceil(count/size), articles: (rows ?? []).slice(0,size).map(sanitizeCard),hasMore:(rows?.length??0)>size };
  });

/** Notas recientes que se clasifican para los filtros de fútbol; las anteriores siguen en el listado general. */
const REGION_SCAN = 3000;
const REGION_BATCH = 1000;
let regionIndex: { at: number; byRegion: Map<string, string[]> } | null = null;

async function footballIndex() {
  if (regionIndex && Date.now() - regionIndex.at < 120_000) return regionIndex.byRegion;
  const now = new Date().toISOString();
  const batches = await Promise.all(Array.from({ length: REGION_SCAN / REGION_BATCH }, (_, i) =>
    supabase.from("articles").select("id, title, excerpt, source_url")
      .eq("category", "futbol").eq("status", "published").lte("published_at", now)
      .order("published_at", { ascending: false }).order("id", { ascending: false })
      .range(i * REGION_BATCH, (i + 1) * REGION_BATCH - 1)));
  const byRegion = new Map<string, string[]>();
  for (const { data, error } of batches) {
    if (error) {
      console.error("footballIndex error", error);
      throw Error("No se pudo cargar el archivo");
    }
    for (const row of data ?? []) {
      const region = footballLabel(sanitizeArticleRow(row));
      if (region) byRegion.set(region, [...(byRegion.get(region) ?? []), row.id]);
    }
  }
  regionIndex = { at: Date.now(), byRegion };
  return byRegion;
}

/** Fútbol filtrado por país o competición, de la nota más reciente a la más antigua. */
export const listFootballRegion = createServerFn({ method: "GET" })
  .inputValidator((d: { region: string; page?: number }) => d)
  .handler(async ({ data }) => {
    if (!footballRegion(data.region)) throw Error("Etiqueta no válida");
    const page = Number.isInteger(data.page) && data.page! > 0 && data.page! <= 10000 ? data.page! : 1;
    const { start, endExclusive } = sportsPageWindow(page, FOOTBALL_PAGE_SIZE);
    const all = (await footballIndex()).get(data.region) ?? [];
    const ids = all.slice(start, endExclusive);
    const pages = Math.ceil(all.length / FOOTBALL_PAGE_SIZE);
    if (!ids.length) return { pages, articles: [] as ArticleRow[], hasMore: false };
    const { data: rows, error } = await supabase.from("articles").select(CARD_FIELDS)
      .in("id", ids).eq("status", "published")
      .order("published_at", { ascending: false }).order("id", { ascending: false });
    if (error) {
      console.error("listFootballRegion error", error);
      throw Error("No se pudo cargar el archivo");
    }
    return { pages, articles: (rows ?? []).map(sanitizeCard), hasMore: page < pages };
  });

/** Historias: publicaciones seleccionadas por la redacción, de cualquier disciplina. */
export const listStories = createServerFn({ method: "GET" })
  .inputValidator((d: { page?: number }) => d)
  .handler(async ({ data }) => {
    const page=Number.isInteger(data.page)&&data.page!>0&&data.page!<=10000?data.page!:1;
    const size=24;
    const now=new Date().toISOString();
    const list = await supabase.from("articles").select(CARD_FIELDS)
      .eq("status","published").lte("published_at",now).not("story_theme","is",null)
      .order("published_at",{ascending:false}).order("id",{ascending:false})
      .range((page-1)*size,page*size);
    if (list.error) {
      console.error("listStories error", list.error);
      throw Error("No se pudo cargar Historias");
    }
    return { articles:(list.data??[]).slice(0,size).map(sanitizeCard), hasMore:(list.data?.length??0)>size };
  });

export type SearchPerson = { slug: string; name: string; portrait: string; portrait_y: number | null };

export const searchArticles = createServerFn({ method: "GET" })
  .inputValidator((d: { q: string; limit?: number }) => d)
  .handler(async ({ data }) => {
    const q = searchTerm(data.q);
    if (!q) return { articles: [] as ArticleRow[], people: [] as SearchPerson[] };
    const limit = Math.min(Math.max(data.limit ?? 30, 1), 60);
    const { publicPeople } = await import("./bureau.server");
    // Without the directory the search still works by headline and summary.
    const people: SearchPerson[] = namedPeople(await publicPeople().catch(() => []), q);
    const { data: rows, error } = await supabase
      .from("articles")
      .select(PUBLIC_ARTICLE_FIELDS)
      .eq("status", "published").lte("published_at",new Date().toISOString())
      .or(searchFilter(q, people))
      .order("published_at", { ascending: false })
      .limit(limit);
    if (error) {
      console.error("searchArticles error", error);
      return { articles: [] as ArticleRow[], people };
    }
    return { articles: (rows ?? []).map(sanitizeRow), people };
  });

export const listByType = createServerFn({ method: "GET" })
  .inputValidator((d: { type: ArticleType; limit?: number }) => d)
  .handler(async ({ data }) => {
    const { data: rows, error } = await supabase
      .from("articles")
      .select(PUBLIC_ARTICLE_FIELDS)
      .eq("article_type", data.type as never)
      .eq("status", "published").lte("published_at",new Date().toISOString())
      .order("published_at", { ascending: false })
      .limit(Math.min(Math.max(data.limit ?? 30, 1), 60));
    if (error) {
      console.error("listByType error", error);
      return { articles: [] as ArticleRow[] };
    }
    return { articles: (rows ?? []).map(sanitizeRow) };
  });

/** Videos produced by DelDeporte and its correspondents, never those of an agency or outlet. */
export const listOriginalVideos = createServerFn({ method: "GET" })
  .inputValidator((d: { limit: number }) => d)
  .handler(async ({ data }) => {
    const { data: rows, error } = await supabase
      .from("articles")
      .select(PUBLIC_ARTICLE_FIELDS)
      .eq("article_type", "video" as never)
      .eq("is_original", true)
      .eq("status", "published").lte("published_at",new Date().toISOString())
      .order("published_at", { ascending: false })
      .limit(Math.min(Math.max(data.limit, 1), 12));
    if (error) {
      console.error("listOriginalVideos error", error);
      return { articles: [] as ArticleRow[] };
    }
    return { articles: (rows ?? []).map(sanitizeRow) };
  });

export const listLive = createServerFn({ method: "GET" }).handler(async () => {
  const { data: rows, error } = await supabase
    .from("articles")
    .select(PUBLIC_ARTICLE_FIELDS)
    .or("is_live.eq.true,article_type.eq.live")
    .eq("status", "published").lte("published_at",new Date().toISOString())
    .order("published_at", { ascending: false })
    .limit(30);
  if (error) {
    console.error("listLive error", error);
    return { articles: [] as ArticleRow[] };
  }
  return { articles: (rows ?? []).map(sanitizeRow) };
});

/** Redirección de una nota retirada (pública: solo devuelve una ruta interna). */
export const articleRedirect = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) => d)
  .handler(async ({ data }) => {
    if (!/^[a-z0-9][a-z0-9-]{0,200}$/.test(data?.slug ?? "")) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tabla sin tipos generados
    const { data: row, error } = await (supabaseAdmin as any)
      .from("article_redirects")
      .select("to_path")
      .eq("from_slug", data.slug)
      .maybeSingle();
    if (error || !row?.to_path || !/^\/[^/]|^\/$/.test(row.to_path)) return null;
    return row.to_path as string;
  });
