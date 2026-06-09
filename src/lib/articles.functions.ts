import { createServerFn } from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { CategorySlug } from "./categories";
import { sanitizeArticleImageUrl } from "./news-images.server";

export interface ArticleRow {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: CategorySlug;
  image_url: string | null;
  author: string;
  featured: boolean;
  published_at: string;
}

function sanitizeRow(row: any): ArticleRow {
  return {
    ...row,
    image_url: sanitizeArticleImageUrl(row.image_url),
  } as ArticleRow;
}

export const listArticles = createServerFn({ method: "GET" })
  .inputValidator((d: { category?: CategorySlug; limit?: number }) => d)
  .handler(async ({ data }) => {
    let q = supabaseAdmin
      .from("articles")
      .select("*")
      .neq("category", "champions" as any)
      .order("published_at", { ascending: false })
      .limit(data.limit ?? 30);
    if (data.category) q = q.eq("category", data.category as never);
    const { data: rows, error } = await q;
    if (error) {
      console.error("listArticles error", error);
      return { articles: [] as ArticleRow[] };
    }
    return { articles: (rows ?? []).map(sanitizeRow) };
  });

export const getArticleBySlug = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) => d)
  .handler(async ({ data }) => {
    const { data: row, error } = await supabaseAdmin
      .from("articles")
      .select("*")
      .eq("slug", data.slug)
      .neq("category", "champions" as any)
      .maybeSingle();
    if (error) {
      console.error("getArticleBySlug error", error);
      return { article: null as ArticleRow | null };
    }
    return { article: row ? sanitizeRow(row) : null };
  });

export const getHomeFeed = createServerFn({ method: "GET" }).handler(async () => {
  const { data: rows, error } = await supabaseAdmin
    .from("articles")
    .select("*")
    .neq("category", "champions" as any)
    .order("published_at", { ascending: false })
    .limit(40);
  if (error) {
    console.error("getHomeFeed error", error);
    return { articles: [] as ArticleRow[] };
  }
  return { articles: (rows ?? []).map(sanitizeRow) };
});

export const searchArticles = createServerFn({ method: "GET" })
  .inputValidator((d: { q: string; limit?: number }) => d)
  .handler(async ({ data }) => {
    const q = data.q.trim();
    if (!q) return { articles: [] as ArticleRow[] };
    const limit = Math.min(Math.max(data.limit ?? 30, 1), 60);
    const pattern = `%${q.replace(/[%_]/g, "")}%`;
    const { data: rows, error } = await supabaseAdmin
      .from("articles")
      .select("*")
      .neq("category", "champions" as any)
      .or(`title.ilike.${pattern},excerpt.ilike.${pattern}`)
      .order("published_at", { ascending: false })
      .limit(limit);
    if (error) {
      console.error("searchArticles error", error);
      return { articles: [] as ArticleRow[] };
    }
    return { articles: (rows ?? []).map(sanitizeRow) };
  });
