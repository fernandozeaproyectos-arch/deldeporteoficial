// ─────────────────────────────────────────────────────────────────────────────
// Motor propio de redacción de posts para Instagram — SIN IA externa.
// Convierte un artículo publicado en un caption editorial con gancho,
// desarrollo, cierre y hashtags por categoría. Cero costo, cero dependencias.
// ─────────────────────────────────────────────────────────────────────────────

import { sanitizeText, dedupeSentences, dedupeSimilar, filterOnTopic, polishHeadline, trimDanglingTail } from "./content-quality";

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

const CLOSERS = [
  "La nota completa, en DelDeporte.com",
  "Historia completa en DelDeporte.com",
  "Todos los detalles, en DelDeporte.com",
  "Seguimos la cobertura en DelDeporte.com",
];

const BASE_TAGS = ["#DelDeporte", "#Deportes", "#Noticias"];

const CATEGORY_TAGS: Record<string, string[]> = {
  futbol: ["#Futbol", "#LaLiga", "#Champions", "#PremierLeague", "#SerieA", "#LigaMX"],
  "formula-1": ["#Formula1", "#F1", "#GranPremio", "#Motorsport", "#Pitlane", "#Paddock"],
  nba: ["#NBA", "#Basquetbol", "#Basketball", "#Hoops", "#Playoffs", "#Duela"],
  tenis: ["#Tenis", "#ATP", "#WTA", "#GrandSlam", "#Roland Garros".replace(" ", ""), "#Wimbledon"],
  nfl: ["#NFL", "#FutbolAmericano", "#Touchdown", "#SuperBowl", "#Quarterback", "#Gridiron"],
  motogp: ["#MotoGP", "#Motociclismo", "#Racing", "#Velocidad", "#Circuito", "#Moto"],
  historias: ["#Historias", "#Cronica", "#Deporte", "#Reportaje", "#Analisis", "#Datos"],
};

function pick<T>(arr: T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length]!;
}

function hashOf(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

function stripEmoji(text: string): string {
  return sanitizeText(text)
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 30);
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function clamp(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(" "));
  return trimDanglingTail(cut.slice(0, stop > 60 ? stop : max)) + "…";
}

/**
 * Caption editorial de 60-80 palabras, sin emojis, con 8-10 hashtags.
 * Gancho = titular; desarrollo = frases reales del cuerpo, sin repetir la entradilla.
 */
export function writeInstagramPost(input: IgPostInput): IgPost {
  const seed = hashOf(input.slug || input.title);
  const closer = pick(CLOSERS, seed >> 3);

  const title = polishHeadline(stripEmoji(input.title.trim()).replace(/[.!]+$/, ""), 170);
  const lead = stripEmoji(input.excerpt);
  // Sólo material del mismo tema del titular y sin frases repetidas: el
  // caption se hereda del artículo ya validado, nunca mezcla otra noticia.
  const onTopic = dedupeSimilar(
    filterOnTopic(title, lead, [lead, ...stripEmoji(input.content).split(/\n\n+/)].filter(Boolean)),
  );
  const pool = sentences(dedupeSentences(onTopic.join(" ")));

  const seen = new Set<string>();
  const body: string[] = [];
  let words = wordCount(title);
  for (const s of pool) {
    const key = s.slice(0, 60).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (words >= 68) break;
    body.push(s);
    words += wordCount(s);
  }

  const hashtags = [...BASE_TAGS, ...(CATEGORY_TAGS[input.category] ?? CATEGORY_TAGS["historias"]!)].slice(0, 10);

  const caption = [title, "", clamp(dedupeSentences(body.join(" ")), 520), "", closer, "", hashtags.join(" ")]
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();


  return { caption: clamp(caption, 2100), hashtags };
}

