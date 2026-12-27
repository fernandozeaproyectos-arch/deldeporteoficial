import type { CategorySlug } from "./categories";
import { publicSection } from "./public-sections";
import { sportsEntities } from "./sports-entities";

export function legacyCategory(path: string) {
  const match = /^\/category\/(futbol|historias|nfl|tenis)(?:\/page\/1)?\/?$/.exec(path);
  if (match) return "/categoria/" + publicSection(match[1] as CategorySlug);
  if (/^\/category\/futbol\/page\/3\/?$/.test(path)) return "/categoria/futbol?pagina=3";
}

// Keep every page within a few clicks of the section front for normal archive sizes.
export function archiveLinks(page: number, total: number) {
  const pages = new Set([1, page - 1, page, page + 1, total]);
  const stride = Math.max(5, Math.ceil(total / 10));
  for (let n = stride; n < total; n += stride) pages.add(n);
  return [...pages].filter(n => n >= 1 && n <= total).sort((a,b) => a-b);
}

type Headline = { title: string; excerpt?: string | null };
export function relevantStories<T extends Headline>(current: Headline, candidates: T[]) {
  const entities = (a: Headline) => sportsEntities(a.title + " " + (a.excerpt || "")) || [];
  const names = new Set(entities(current).map(e => e.name));
  const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const seen = new Set([key(current.title)]);
  const related: T[] = [], others: T[] = [];
  for (const item of candidates) {
    const title = key(item.title);
    if (!title || seen.has(title)) continue;
    seen.add(title);
    (entities(item).some(e => names.has(e.name)) ? related : others).push(item);
  }
  return [...related, ...others].slice(0, 4);
}
