// Guía de redacción para corresponsales: Google premia las notas con texto propio y suficiente.
export const MIN_WORDS = 300;

/** Palabras reales del texto (sin etiquetas HTML ni enlaces sueltos). */
export function wordCount(text: string | null | undefined) {
  const plain = String(text ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/https?:\/\/\S+/g, " ");
  return (plain.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length;
}

export type TextLevel = "vacio" | "corto" | "casi" | "bien";
export function textLevel(words: number): TextLevel {
  if (words === 0) return "vacio";
  if (words < MIN_WORDS * 0.6) return "corto";
  if (words < MIN_WORDS) return "casi";
  return "bien";
}

export const WRITING_GUIDE: { title: string; tip: string }[] = [
  { title: "Qué pasó", tip: "En el primer párrafo: quién, qué, dónde y cuándo. Lo más importante primero." },
  { title: "Lo que solo tú viste", tip: "Ambiente del estadio, la afición, un detalle del entrenamiento, lo que no sale en la tele." },
  { title: "Citas", tip: "Lo que te dijeron jugadores, aficionados o el club, entre comillas y con nombre." },
  { title: "Datos y contexto", tip: "El resultado, la racha, qué está en juego en el próximo partido." },
  { title: "Tus fotos y video", tip: "Adjunta tus fotos propias y el enlace del video: es lo que nadie más tiene." },
];
