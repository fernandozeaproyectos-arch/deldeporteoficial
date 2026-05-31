export type CategorySlug =
  | "mundial-2026"
  | "champions"
  | "futbol"
  | "formula-1"
  | "historias";

export interface CategoryMeta {
  slug: CategorySlug;
  name: string;
  short: string;
  description: string;
  accent: "red" | "gold" | "blue";
}

export const CATEGORIES: CategoryMeta[] = [
  {
    slug: "mundial-2026",
    name: "Mundial 2026",
    short: "Mundial",
    description: "Todo el camino rumbo a la Copa del Mundo de Estados Unidos, México y Canadá.",
    accent: "gold",
  },
  {
    slug: "champions",
    name: "Champions League",
    short: "Champions",
    description: "La élite de Europa, partido a partido.",
    accent: "blue",
  },
  {
    slug: "futbol",
    name: "Fútbol",
    short: "Fútbol",
    description: "Ligas, selecciones y traspasos al instante.",
    accent: "red",
  },
  {
    slug: "formula-1",
    name: "Fórmula 1",
    short: "F1",
    description: "Grandes premios, pilotos y escuderías al máximo nivel.",
    accent: "red",
  },
  {
    slug: "historias",
    name: "Historias",
    short: "Historias",
    description: "Crónicas, perfiles y reportajes que trascienden el marcador.",
    accent: "gold",
  },
];

export const CATEGORY_MAP: Record<CategorySlug, CategoryMeta> = CATEGORIES.reduce(
  (acc, c) => ({ ...acc, [c.slug]: c }),
  {} as Record<CategorySlug, CategoryMeta>,
);
