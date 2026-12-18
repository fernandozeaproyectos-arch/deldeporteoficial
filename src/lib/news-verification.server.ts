// ─────────────────────────────────────────────────────────────────────────────
// Verificación cruzada de hechos — sin IA.
// Antes de publicar una nota, se busca el mismo suceso en otros medios y se
// comparan los datos duros (marcadores, cifras). Si 2+ fuentes independientes
// coinciden → la nota se publica. Si hay contradicción en un dato central o
// sólo existe una fuente → la nota queda "pendiente de verificación".
// ─────────────────────────────────────────────────────────────────────────────

export type VerificationStatus = "verified" | "single-source" | "conflict";

export interface VerificationResult {
  status: VerificationStatus;
  /** Hosts distintos que reportan el mismo suceso (incluye la fuente original). */
  sources: string[];
  /** Motivo cuando no está verificado. */
  reason?: string;
  /** Marcadores detectados en otras fuentes que contradicen a la original. */
  conflicts: string[];
  /** Etapa del resultado detectada: medio tiempo / preliminar / final. */
  resultStage: "medio tiempo" | "preliminar" | "final" | null;
  /** true si el material es un rumor / información sin confirmar. */
  unconfirmed: boolean;
  /**
   * true si la nota puede salir automáticamente (web + Instagram).
   * Se bloquea sólo cuando hay contradicción de datos duros, lenguaje de rumor
   * o un marcador todavía en juego. Una sola fuente confiable NO bloquea:
   * la automatización no puede depender de que el contraste externo responda.
   */
  publishable: boolean;
}


const STOP = new Set([
  "para","como","desde","hasta","sobre","entre","tras","este","esta","estos","estas",
  "pero","porque","cuando","mientras","luego","tambien","muy","mas","menos","todo",
  "todos","todas","fueron","estaba","estaban","contra","cada","donde","ante","hacia",
  "sera","sus","con","del","las","los","una","uno","por","que","the","and","its",
]);

const RUMOR_RX =
  /\b(rumor(?:es)?|se rumorea|suena para|estar[ií]a interesado|interesado en|podr[ií]a fichar|podr[ií]a llegar|sonar[ií]a|no confirmad[oa]|sin confirmar|presuntamente|al parecer|trascendi[oó]|versiones apuntan|seg[uú]n versiones|especulaci[oó]n)\b/i;

const HALF_RX = /\b(medio\s*tiempo|entretiempo|descanso|primer\s*tiempo|al\s*medio\s*tiempo)\b/i;
const LIVE_RX = /\b(en\s*vivo|en\s*directo|minuto\s*\d{1,3}|marcador\s*parcial|parcial\s+(?:de\s+)?\d+|va\s*ganando|se\s*juega)\b/i;
const FINAL_RX = /(?<!\p{L})(marcador\s*final|resultado\s*final|final del partido|termin[oó]\s*el\s*partido|venci[oó]|gan[oó]|derrot[oó]|se\s*impuso)(?!\p{L})/iu;

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Tokens significativos (nombres propios, equipos, ligas) del titular. */
export function keyTokens(text: string, max = 8): string[] {
  const out: string[] = [];
  for (const w of normalize(text).split(" ")) {
    if (w.length < 4 || STOP.has(w) || out.includes(w)) continue;
    out.push(w);
    if (out.length >= max) break;
  }
  return out;
}

/** Marcadores tipo 2-1 / 3 - 0 presentes en un texto. */
function scorelines(text: string): string[] {
  const found = text.match(/\b(\d{1,2})\s*[-–:]\s*(\d{1,2})\b/g) ?? [];
  return [...new Set(found.map((s) => s.replace(/\s|–|:/g, "-")))];
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

interface Headline {
  title: string;
  host: string;
}

/** Búsqueda ligera (sólo titulares) en Google News RSS. */
async function searchHeadlines(query: string): Promise<Headline[]> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=es-419&gl=MX&ceid=MX:es-419`;
  try {
    const res = await fetch(url, {
      headers: { "user-agent": "Mozilla/5.0 DelDeporte/1.0" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = xml.split(/<item>/).slice(1, 26);
    const out: Headline[] = [];
    for (const chunk of items) {
      const rawTitle = /<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/.exec(chunk)?.[1] ?? "";
      const link = /<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/.exec(chunk)?.[1] ?? "";
      const src = /<source[^>]*url="([^"]+)"/.exec(chunk)?.[1] ?? link;
      const title = rawTitle.replace(/\s*[-–|]\s*[^-–|]+$/, "").trim();
      const host = hostOf(src);
      if (!title || !host) continue;
      out.push({ title, host });
    }
    return out;
  } catch {
    return [];
  }
}

export function detectResultStage(text: string): VerificationResult["resultStage"] {
  if (/\b(en\s*vivo|en\s*directo|va\s*ganando|se\s*juega)\b/i.test(text)) return "preliminar";
  if (FINAL_RX.test(text)) return "final";
  if (HALF_RX.test(text)) return "medio tiempo";
  if (LIVE_RX.test(text)) return "preliminar";
  return null;
}

/**
 * Contrasta el suceso contra otros medios. Requiere al menos 2 fuentes
 * independientes que coincidan; si algún marcador se contradice, devuelve
 * "conflict" y la nota no debe publicarse.
 */
export async function verifyFacts(input: {
  title: string;
  description?: string;
  body?: string;
  sourceHost: string;
}): Promise<VerificationResult> {
  const fullText = `${input.title} ${input.description ?? ""} ${input.body ?? ""}`;
  const resultStage = detectResultStage(fullText);
  const unconfirmed = RUMOR_RX.test(fullText);

  const tokens = keyTokens(input.title, 6);
  const sources = new Set<string>();
  const origin = input.sourceHost.replace(/^www\./, "").toLowerCase();
  if (origin) sources.add(origin);

  // Un resultado todavía en juego o material de rumor nunca sale solo.
  const blocked = unconfirmed || (resultStage !== null && resultStage !== "final");

  if (tokens.length < 2) {
    return {
      status: "single-source",
      sources: [...sources],
      reason: "titular sin entidades suficientes para contrastar",
      conflicts: [],
      resultStage,
      unconfirmed,
      publishable: !blocked,
    };
  }

  const headlines = await searchHeadlines(tokens.slice(0, 5).join(" "));
  const originScores = scorelines(fullText);
  const conflicts: string[] = [];

  for (const h of headlines) {
    if (!h.host || h.host === origin) continue;
    const norm = normalize(h.title);
    const hits = tokens.filter((t) => norm.includes(t)).length;
    if (hits < 2) continue;
    sources.add(h.host);
    if (originScores.length > 0) {
      for (const s of scorelines(h.title)) {
        if (!originScores.includes(s) && !conflicts.includes(s)) conflicts.push(s);
      }
    }
  }

  if (conflicts.length > 0) {
    return {
      status: "conflict",
      sources: [...sources],
      reason: `marcadores contradictorios entre fuentes (${originScores.join(", ")} vs ${conflicts.join(", ")})`,
      conflicts,
      resultStage,
      unconfirmed,
      publishable: false,
    };
  }

  if (sources.size < 2) {
    return {
      status: "single-source",
      sources: [...sources],
      reason: "sólo una fuente reporta el suceso",
      conflicts: [],
      resultStage,
      unconfirmed,
      publishable: !blocked,
    };
  }

  return {
    status: "verified",
    sources: [...sources],
    conflicts: [],
    resultStage,
    unconfirmed,
    publishable: !blocked,
  };
}

/** Etiqueta legible que se guarda en la columna `source` del artículo. */
export function verificationTag(result: VerificationResult): string {
  const list = result.sources.slice(0, 4).join(", ");
  if (result.status === "verified" && result.publishable) return `verificado: ${list}`;
  if (result.publishable) return `fuente unica: ${list}`;
  return `pendiente de verificación (${result.reason ?? (result.unconfirmed ? "información no confirmada" : "sin contraste")})`;
}


// ── Cuándo basta UNA fuente ─────────────────────────────────────────────────
const SCORE_CLAIM_RX = /\b\d{1,2}\s*[-–:]\s*\d{1,2}\b/;
const TRANSFER_RX = /\b(fichaje|fichar|traspaso|refuerzo|firmar[aá]?|llegar[aá]? al|nuevo jugador)\b/i;
const ACCUSATION_RX =
  /\b(acusad[oa]|acusaci[oó]n de (abuso|agresi[oó]n|fraude|dopaje)|agresi[oó]n sexual|abuso sexual|violencia de g[eé]nero|dopaje|amaño|ama[ñn]o de partidos|lavado de dinero|detenid[oa]|arrestad[oa])\b/i;

/**
 * Regla ÚNICA de verificación adicional. Una fuente original, identificable
 * y confiable basta para declaraciones, entrevistas, anuncios oficiales,
 * lesiones, contratos o información propia atribuida. Sólo se exige más
 * contraste cuando se afirma un resultado sin fuente oficial, hay versiones
 * contradictorias, una acusación grave, un rumor de fichaje o la fuente no es
 * confiable. Devuelve el motivo de bloqueo o null.
 */
export function extraVerificationReason(input: {
  text: string;
  official: boolean;
  trusted: boolean;
  verification: Pick<VerificationResult, "status" | "sources" | "unconfirmed" | "resultStage">;
  /** true si el marcador final está confirmado en nuestros marcadores oficiales (API-Football, FT). */
  fixtureConfirmed?: boolean;
}): string | null {
  const { text, trusted, verification: v } = input;
  const official = input.official || !!input.fixtureConfirmed;
  const independent = v.sources.length;
  if (v.status === "conflict") return "sources_conflict";
  if (!official && !trusted) return "result_not_verified: fuente no confiable o no identificable";
  if (!input.fixtureConfirmed && v.resultStage === "medio tiempo") {
    return "result_not_verified: marcador todavía en juego";
  }
  // Un medio confiable basta para resultados y postpartido (regla editorial).
  const claimsResult = SCORE_CLAIM_RX.test(text) || v.resultStage === "final";
  if (claimsResult && !official && !trusted && independent < 2) {
    return "result_not_verified: resultado sin fuente oficial ni dos medios independientes";
  }
  if (v.unconfirmed && TRANSFER_RX.test(text)) return "result_not_verified: rumor de fichaje sin confirmar";
  if (ACCUSATION_RX.test(text) && !official && independent < 2) {
    return "result_not_verified: acusación grave con una sola fuente";
  }
  return null;
}
