import { hasReadyCover } from "./cover-delivery";
import { isDisplayable } from "./display-quality";
import { mosaicCoverKey } from "./home-feed";

/** Historias: selección editorial transversal. El tema no sustituye a la disciplina. */
export const STORY_THEME_SLUGS = [
  "leyendas", "rivalidades", "superacion", "curiosidades", "historia-deportiva", "exclusivas",
] as const;
export type StoryTheme = (typeof STORY_THEME_SLUGS)[number];

export const STORY_THEMES: ReadonlyArray<{ slug: StoryTheme; name: string }> = [
  { slug: "leyendas", name: "Leyendas" },
  { slug: "rivalidades", name: "Rivalidades" },
  { slug: "superacion", name: "Superación" },
  { slug: "curiosidades", name: "Curiosidades" },
  { slug: "historia-deportiva", name: "Historia deportiva" },
  { slug: "exclusivas", name: "Exclusivas" },
];

export function isStoryTheme(value: unknown): value is StoryTheme {
  return typeof value === "string" && (STORY_THEME_SLUGS as readonly string[]).includes(value);
}

export function storyThemeName(value: unknown): string | null {
  return STORY_THEMES.find((theme) => theme.slug === value)?.name ?? null;
}

/** Checkbox editorial: conserva la marca anterior; las nuevas usan el marcador genérico. */
export function storySelectionValue(
  canPublish: boolean,
  included: boolean,
  previous: string | null | undefined,
): string | null | undefined {
  if (!canPublish) return undefined;
  return included ? previous || "historia-deportiva" : null;
}

/**
 * Regla de autorización para marcar o desmarcar. `undefined` = el campo no se
 * envió y el valor guardado se conserva. Devuelve el motivo del rechazo o null.
 */
export function storyThemeProblem(input: {
  canPublish: boolean;
  theme: string | null | undefined;
  isOriginal: boolean;
  flagged: boolean;
}): string | null {
  if (input.theme === undefined) return null;
  if (!input.canPublish) return "Forbidden";
  if (input.theme === null) return null;
  if (!isStoryTheme(input.theme)) return "Tema de Historias no válido.";
  if (input.flagged) return "Esta nota tiene avisos de calidad pendientes y no puede entrar en Historias.";
  if (input.theme === "exclusivas" && !input.isOriginal) {
    return "«Exclusivas» sólo admite contenido editorial original.";
  }
  return null;
}

type Story = {
  id: string;
  title: string;
  excerpt?: string | null;
  category: string;
  published_at: string;
  updated_at?: string | null;
  story_theme?: string | null;
  image_url?: string | null;
  image_status?: string | null;
  status?: string | null;
  is_original?: boolean | null;
  review_reason?: string | null;
  needs_source_review?: boolean | null;
};

/** Seleccionada, publicada con fecha real no futura, portada lista y titular apto. */
export function isStoryEligible(article: Story, nowMs: number): boolean {
  const at = Date.parse(article.published_at);
  return isStoryTheme(article.story_theme) &&
    Number.isFinite(at) && at <= nowMs &&
    !(article.story_theme === "exclusivas" && article.is_original === false) &&
    hasReadyCover(article) && isDisplayable(article);
}

/**
 * Bloque de portada: entre `min` y `max` historias distintas, sin límite de
 * antigüedad y sin repetir lo ya mostrado. Una portada que falla se sustituye
 * por la siguiente elegible. Con menos de `min`, el bloque no se muestra.
 */
export function pickHomeStories<T extends Story>(
  stories: readonly T[],
  shownIds: ReadonlySet<string>,
  failedCovers: ReadonlySet<string>,
  nowMs: number,
  min = 3,
  max = 4,
): T[] {
  const unique = new Map<string, T>();
  for (const story of stories) {
    if (unique.has(story.id) || shownIds.has(story.id) || !isStoryEligible(story, nowMs) ||
      failedCovers.has(mosaicCoverKey(story))) continue;
    unique.set(story.id, story);
  }
  const chosen = [...unique.values()]
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at) || a.id.localeCompare(b.id))
    .slice(0, Math.max(0, max));
  return chosen.length >= min ? chosen : [];
}

const storyDate = new Intl.DateTimeFormat("es-MX", {
  day: "numeric", month: "long", year: "numeric", timeZone: "America/Mexico_City",
});

/** Fecha real de publicación, igual en servidor y navegador. */
export function formatStoryDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : storyDate.format(date);
}
