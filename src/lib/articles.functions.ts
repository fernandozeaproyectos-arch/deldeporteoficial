import { createServerFn } from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { CategorySlug } from "./categories";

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

export const listArticles = createServerFn({ method: "GET" })
  .inputValidator((d: { category?: CategorySlug; limit?: number }) => d)
  .handler(async ({ data }) => {
    let q = supabaseAdmin
      .from("articles")
      .select("*")
      .order("published_at", { ascending: false })
      .limit(data.limit ?? 30);
    if (data.category) q = q.eq("category", data.category);
    const { data: rows, error } = await q;
    if (error) {
      console.error("listArticles error", error);
      return { articles: [] as ArticleRow[] };
    }
    return { articles: (rows ?? []) as ArticleRow[] };
  });

export const getArticleBySlug = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) => d)
  .handler(async ({ data }) => {
    const { data: row, error } = await supabaseAdmin
      .from("articles")
      .select("*")
      .eq("slug", data.slug)
      .maybeSingle();
    if (error) {
      console.error("getArticleBySlug error", error);
      return { article: null as ArticleRow | null };
    }
    return { article: (row ?? null) as ArticleRow | null };
  });

export const getHomeFeed = createServerFn({ method: "GET" }).handler(async () => {
  const { data: rows, error } = await supabaseAdmin
    .from("articles")
    .select("*")
    .order("published_at", { ascending: false })
    .limit(40);
  if (error) {
    console.error("getHomeFeed error", error);
    return { articles: [] as ArticleRow[] };
  }
  return { articles: (rows ?? []) as ArticleRow[] };
});
