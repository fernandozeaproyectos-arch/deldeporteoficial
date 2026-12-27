import { queryOptions, useQuery } from "@tanstack/react-query";
import { lang } from "@/lib/i18n/core";
import { translatedTitles } from "@/lib/translations.functions";

export const titlesQuery = (code: "en" | "pt") =>
  queryOptions({ queryKey: ["story-titles", code], queryFn: () => translatedTitles({ data: { lang: code } }), staleTime: 300_000, retry: 0 });

/** Titular, bajada y dirección en el idioma de la página. En español no consulta ni cambia nada. */
export function useLocalStories() {
  const code = lang();
  const { data } = useQuery({ ...titlesQuery(code === "pt" ? "pt" : "en"), enabled: code !== "es" });
  return <T extends { id: string; slug: string; title: string }>(story: T): T => {
    const t = code === "es" ? undefined : data?.[story.id];
    if (!t) return story;
    return { ...story, slug: t.slug, title: t.title, ...("excerpt" in story ? { excerpt: t.excerpt } : {}) };
  };
}
