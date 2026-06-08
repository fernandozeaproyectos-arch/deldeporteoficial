export type CategorySlug =
  | "mundial-2026"
  | "futbol"
  | "formula-1"
  | "nba"
  | "tenis"
  | "nfl"
  | "motogp"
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
    slug: "nba",
    name: "NBA",
    short: "NBA",
    description: "La liga estadounidense de baloncesto: partidos, traspasos y estrellas.",
    accent: "blue",
  },
  {
    slug: "tenis",
    name: "Tenis",
    short: "Tenis",
    description: "Grand Slams, ATP, WTA y los protagonistas del circuito.",
    accent: "gold",
  },
  {
    slug: "nfl",
    name: "NFL",
    short: "NFL",
    description: "Fútbol americano profesional: temporada regular, playoffs y Super Bowl.",
    accent: "blue",
  },
  {
    slug: "motogp",
    name: "MotoGP",
    short: "MotoGP",
    description: "El mundial de motociclismo más rápido del planeta.",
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
