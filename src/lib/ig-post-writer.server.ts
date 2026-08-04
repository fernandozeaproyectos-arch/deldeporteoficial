// ─────────────────────────────────────────────────────────────────────────────
// Motor propio de redacción de posts para Instagram — SIN IA externa.
// Convierte un artículo publicado en un caption editorial con gancho,
// desarrollo, cierre y hashtags por categoría. Cero costo, cero dependencias.
// ─────────────────────────────────────────────────────────────────────────────

export interface IgPostInput {
  title: string;
  excerpt: string;
  content: string;
  category: string;
  slug: string;
}

export interface IgPost {
  caption: string;
  hashtags: string[];
}

const HOOKS: Record<string, string[]> = {
  "mundial-2026": ["Rumbo al Mundial", "Camino a 2026", "Fiebre mundialista"],
  futbol: ["Lo último del fútbol", "En el césped", "Balón en juego"],
  "formula-1": ["A fondo en la F1", "Semáforo en verde", "Vuelta rápida"],
  nba: ["Desde la duela", "Ritmo NBA", "Últimos minutos"],
  tenis: ["Punto de quiebre", "Desde la pista", "Match point"],
  nfl: ["Cuarta y gol", "Desde el emparrillado", "Snap inicial"],
  motogp: ["A todo gas", "Curva cerrada", "Semáforo apagado"],
  historias: ["La historia detrás", "Más allá del marcador", "Crónica del día"],
};

const CLOSERS = [
  "Lee la nota completa en DelDeporte.com",
  "Historia completa en DelDeporte.com",
  "Todos los detalles en DelDeporte.com",
  "Seguimos la cobertura en DelDeporte.com",
];

const BASE_TAGS = ["#DelDeporte", "#Deportes", "#Noticias"];

const CATEGORY_TAGS: Record<string, string[]> = {
  "mundial-2026": ["#Mundial2026", "#CopaDelMundo", "#FIFA", "#Futbol"],
  futbol: ["#Futbol", "#LaLiga", "#Champions", "#PremierLeague"],
  "formula-1": ["#Formula1", "#F1", "#GranPremio", "#Motorsport"],
  nba: ["#NBA", "#Basquetbol", "#Basketball", "#Hoops"],
  tenis: ["#Tenis", "#ATP", "#WTA", "#GrandSlam"],
  nfl: ["#NFL", "#FutbolAmericano", "#Touchdown", "#SuperBowl"],
  motogp: ["#MotoGP", "#Motociclismo", "#Racing", "#Velocidad"],
  historias: ["#Historias", "#Cronica", "#Deporte", "#Reportaje"],
};

function pick<T>(arr: T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length]!;
}

function hashOf(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

function firstParagraph(content: string): string {
  const p = content.split(/\n\n+/).find((x) => x.trim().length > 60) ?? "";
  return p.replace(/\s+/g, " ").trim();
}

function clamp(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(" "));
  return cut.slice(0, stop > 60 ? stop : max).replace(/[,;:\s]+$/, "") + "…";
}

export function writeInstagramPost(input: IgPostInput): IgPost {
  const seed = hashOf(input.slug || input.title);
  const hook = pick(HOOKS[input.category] ?? HOOKS["historias"]!, seed);
  const closer = pick(CLOSERS, seed >> 3);

  const lead = clamp(input.excerpt.replace(/\s+/g, " ").trim(), 220);
  const body = clamp(firstParagraph(input.content), 320);

  const hashtags = [...BASE_TAGS, ...(CATEGORY_TAGS[input.category] ?? [])].slice(0, 8);

  const caption = [
    `${hook.toUpperCase()} — ${input.title.trim()}`,
    "",
    lead,
    body && body !== lead ? `\n${body}` : "",
    "",
    `🔗 ${closer}`,
    "",
    hashtags.join(" "),
  ]
    .filter((line) => line !== undefined)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { caption: clamp(caption, 2100), hashtags };
}
