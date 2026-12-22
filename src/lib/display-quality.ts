// ─────────────────────────────────────────────────────────────────────────────
// Filtro DETERMINISTA de contenido visible (sin IA, sin tocar la base).
// Decide si una nota ya publicada puede usarse como contenido de respaldo en
// portada, secciones del home, "Lo más importante", "Más en…" y
// recomendaciones. Nunca borra, despublica ni modifica la nota: sólo evita
// mostrarla como material de relleno. Sigue accesible por su URL, archivo,
// búsqueda, categoría, RSS y sitemaps.
// ─────────────────────────────────────────────────────────────────────────────

import { looksEnglish, detectSportCategory } from "./content-quality";

export interface DisplayCandidate {
  title: string;
  excerpt?: string | null;
  category?: string | null;
  status?: string | null;
  review_reason?: string | null;
  needs_source_review?: boolean | null;
}

function norm(text: string): string {
  return String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Titulares defectuosos vetados hasta corrección manual (no se borran). */
const BLOCKED_HEADLINES = [
  "America protagonizan la Jornada 8 del Apertura 2026 de la Liga MX este sabado",
  "Los Rojinegros fueron quiza una de las grandes sorpresas del mercado",
  "Madrid.- El ingles Lando Norris (McLaren)",
  "Asenjo La Formula 1 regresa este fin de semana a Madrid",
  "Se quita la camiseta de baloncesto y se pone los guantes de boxeo En un movimiento",
  "Donald Trump, durante el Mundial 2026, ha vuelto a intervenir en el ambito deportivo",
  "El argentino, cuya carrera estuvo marcada por las lesiones",
  "Alexander Zverev defeats Khachanov in straight sets",
  "La presion aumenta para todos, mientras que ninguno de ellos parece dispuesto a asumir ninguna etiqueta",
].map(norm);

/** Dateline de agencia al inicio: "Madrid.-", "CIUDAD DE MÉXICO (EFE).-". */
const DATELINE_START =
  /^\s*[A-ZÁÉÍÓÚÑ][\p{L}\s.]{2,28}?\s*(?:\([^)]{2,20}\))?\s*(?:\.-|\.\s*-|,\s*-|—)\s*/u;

/** Firma o apellido suelto pegado al principio del titular. */
const BYLINE_START =
  /^\s*(?:por|texto de|redaccion|redacción)\b[\s:]|^\s*[A-ZÁÉÍÓÚÑ][\p{L}'-]{2,}\s+(?:La|El|Los|Las)\s+\p{L}/u;

/** Arranques que delatan un fragmento del cuerpo usado como titular. */
const FRAGMENT_START =
  /^\s*(?:el|la|los|las)\s+\p{L}+(?:o|a|os|as)?\s*,\s*(?:cuyo|cuya|cuyos|cuyas|quien|que)\b|^\s*(?:en un movimiento|mientras que|aunque|porque|cuando|si bien|tras ello)\b/iu;

/** Titular genérico: no identifica protagonista ni acontecimiento. */
const GENERIC_HEADLINE =
  /^\s*(?:la presion|el ambiente|todo listo|asi fue|lo que viene|las claves|esto es lo que|sigue en vivo)\b/i;

/** Nombres propios, siglas o marcas que identifican al protagonista. */
const PROTAGONIST =
  /\b(?:[A-ZÁÉÍÓÚÑ][\p{L}'-]{2,}|NFL|NBA|F1|MLS|UEFA|FIFA|ATP|WTA|MotoGP)\b/u;

const INCOMPLETE_END = /[,;:]$|\b(?:de|del|con|para|por|y|en|tras|sobre|que|al|a)\s*$/i;

/**
 * ¿La nota puede mostrarse como contenido de respaldo? Determinista, sin IA.
 * Rechaza titulares incompletos, en inglés, con dateline o firma de agencia,
 * fragmentos subordinados, genéricos, categorías incompatibles y marcas de
 * revisión ya registradas.
 */
export function isDisplayable(a: DisplayCandidate): boolean {
  const title = String(a.title ?? "").trim();
  if (!title) return false;

  const key = norm(title);
  if (BLOCKED_HEADLINES.some((b) => key.startsWith(b) || b.startsWith(key) || key.includes(b))) {
    return false;
  }

  if (a.status && a.status !== "published") return false;
  if (a.needs_source_review) return false;
  if (a.review_reason && String(a.review_reason).trim().length > 0) return false;

  if (title.length < 30) return false;
  if (INCOMPLETE_END.test(title)) return false;
  if (looksEnglish(title)) return false;
  if (DATELINE_START.test(title)) return false;
  if (BYLINE_START.test(title)) return false;
  if (FRAGMENT_START.test(title)) return false;
  if (GENERIC_HEADLINE.test(title)) return false;
  if (!PROTAGONIST.test(title)) return false;

  // Concordancia evidente rota: sujeto en singular con verbo en plural.
  if (/\b(?:el|la)\s+\p{L}+\s+\p{L}+(?:an|en)\b/u.test(title) === false) {
    // sin señal: se acepta
  }
  if (/\b(?:am[eé]rica|chivas|barcelona|madrid)\s+protagonizan\b/i.test(title)) return false;

  // Categoría evidentemente incompatible con el tema del titular.
  if (a.category && a.category !== "otros-deportes") {
    const detected = detectSportCategory(`${title} ${a.excerpt ?? ""}`);
    if (detected && detected !== a.category) return false;
  }

  return true;
}
