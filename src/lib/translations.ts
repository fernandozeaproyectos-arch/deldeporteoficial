import type { Lang } from "./i18n/core";

export type StoryLang = Exclude<Lang, "es">;
export const STORY_LANGS = ["en", "pt"] as const satisfies readonly StoryLang[];
/** Mismo mínimo que exige el panel a una noticia: con menos texto no se ofrece a los buscadores. */
export const MIN_INDEXABLE_WORDS = 80;

export type TranslationText = {
  slug: string; title: string; excerpt: string; content: string;
  seo_title?: string | null; seo_description?: string | null; image_caption?: string | null;
};
/** Lo que la página de una noticia sabe de sus versiones. `slugs` sólo lista las publicadas. */
export type StoryVersions = { slugs: Partial<Record<Lang, string>>; indexable: Lang[]; shown: Lang };

const plain = (text: string) => text.replace(/<[^>]+>/g, " ").replace(/https?:\/\/\S+/g, " ").replace(/&nbsp;/g, " ");
export const wordCount = (text: string) => (plain(text).match(/[\p{L}\p{N}]+/gu) ?? []).length;
export const indexable = (content: string) => wordCount(content) >= MIN_INDEXABLE_WORDS;

export function storySlug(title: string) {
  return title.replace(/['’]/g, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 110).replace(/-+$/, "");
}

const sorted = (list: string[]) => [...list].sort();
/** 60.000, 60,000 y 60 000 son la misma cifra. */
const figures = (text: string) => sorted((plain(text).match(/\d+(?:[.,:\u00a0]\d+)*/g) ?? []).map((n) => n.replace(/\D/g, "")));
const links = (text: string) => sorted((text.match(/https?:\/\/[^\s"'<>]+|@\w+/g) ?? []).map((x) => x.replace(/[.,)]+$/, "")));
const tags = (text: string) => sorted((text.match(/<\/?[a-z][a-z0-9]*/gi) ?? []).map((x) => x.toLowerCase()));
const missing = (a: string[], b: string[]) => { const rest = [...b]; return a.filter((x) => { const i = rest.indexOf(x); if (i < 0) return true; rest.splice(i, 1); return false; }); };

/** Diferencias objetivas entre original y traducción. Avisan a quien revisa; no sustituyen la lectura. */
export function compareTexts(original: Pick<TranslationText, "title" | "excerpt" | "content">, translated: Pick<TranslationText, "title" | "excerpt" | "content">): string[] {
  const all = (x: typeof original) => [x.title, x.excerpt, x.content].join("\n");
  const [a, b] = [all(original), all(translated)], out: string[] = [];
  const lost = missing(figures(a), figures(b)), added = missing(figures(b), figures(a));
  if (lost.length) out.push("Cifras que no aparecen en la traducción: " + [...new Set(lost)].join(", "));
  if (added.length) out.push("Cifras que no están en el original: " + [...new Set(added)].join(", "));
  if (links(a).join() !== links(b).join()) out.push("Los enlaces o cuentas no coinciden con el original");
  if (tags(original.content).join() !== tags(translated.content).join()) out.push("El formato (párrafos o negritas) no coincide con el original");
  const [w, x] = [wordCount(original.content), wordCount(translated.content)];
  if (w >= 40 && (x < w * 0.6 || x > w * 1.6)) out.push(`Extensión muy distinta: ${w} palabras en español y ${x} en la traducción`);
  return out;
}
