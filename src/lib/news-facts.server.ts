import { redactFactualSentence } from "./factual-redaction";
import { varyEditorialLanguage } from "./editorial-glossary";
// =====================================================================
// CAPA DE HECHOS — DelDeporte
//
// Las fuentes externas se usan SOLO para identificar y verificar hechos.
// Este módulo:
//   1. Parte el material de origen en oraciones.
//   2. Descarta opinión, valoración y relleno literario de la fuente.
//   3. Conserva únicamente oraciones con información verificable
//      (datos, marcadores, fechas, nombres, cifras, declaraciones).
//   4. Reconstruye cada hecho con sintaxis propia (reordenado de cláusulas,
//      conectores propios, sin muletillas) y lo agrupa en:
//      ENTRADA → DESARROLLO → CONTEXTO → QUÉ SIGUE.
//   5. Atribuye de forma explícita lo que sólo sostiene otro medio.
//
// NUNCA inventa datos: si un hecho no está en el material, no se escribe.
// =====================================================================

import { polishHeadline } from "./content-quality";

// ── Muletillas y frases de relleno prohibidas ────────────────────────────────
export const BANNED_PHRASES: RegExp[] = [
  /en ese cruce/i,
  /visto en c[aá]mara lenta/i,
  /c[aá]mara lenta/i,
  /el peso hist[oó]rico de la camiseta/i,
  /peso hist[oó]rico/i,
  /tablero mundialista/i,
  /la mirada se mueve/i,
  /el movimiento aterriza/i,
  /aterriza en el vestuario/i,
  /a partir de ah[íi], el partido/i,
  /el bal[oó]n cuenta la historia/i,
  /la pelota no miente/i,
  /el fútbol dio otra lecci[oó]n/i,
  /una noche para el recuerdo/i,
  /nadie lo vio venir/i,
  /el destino quiso/i,
];

export function hasBannedPhrases(text: string): string | null {
  for (const re of BANNED_PHRASES) if (re.test(text)) return re.source;
  return null;
}

// ── Opinión / valoración de la fuente ────────────────────────────────────────
const OPINION_RE =
  /\b(creo|creemos|opino|me parece|sin duda|sin lugar a dudas|lamentablemente|afortunadamente|por suerte|incre[íi]ble|espectacular|impresionante|maravillos[oa]|verg[üu]enza|deber[íi]a|merec[íi]a|habr[íi]a que|qu[ié]z[aá]s?|tal vez|posiblemente|se rumorea|todo indica que|no cabe duda)\b/i;

const QUESTION_RE = /^[¿?]|\?$/;

// Verbos de reporte: la afirmación depende de un medio → exige atribución.
const REPORTED_RE =
  /\b(asegur[oó]|afirm[oó]|revel[oó]|adelant[oó]|inform[oó]|apunt[oó]|sostiene|sostuvo|seg[uú]n|de acuerdo con|trascendi[oó]|habr[íi]a|estar[íi]a|negocia|interesad[oa])\b/i;

// Señales de hecho verificable: cifras, acciones concretas, nombres propios
// o términos deportivos objetivos. Lo que no encaja aquí no se publica.
const NUMBER_WORD_RE =
  /\b(un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cien|mil|primer[ao]?|segund[ao]|tercer[ao]?|cuart[ao]|[uú]ltim[ao])\b/i;

const SPORT_TERM_RE =
  /\b(gol|goles|minuto|marcador|lesi[oó]n|lesionad[oa]|contrato|temporada|jornada|final|semifinal|torneo|liga|campeonato|t[íi]tulo|puntos|partido|carrera|circuito|equipo|club|pilotos?|entrenador|t[eé]cnico|fichaje|traspaso|ranking|set|cuartos)\b/i;

const PAST_ACTION_RE = /\b[a-záéíóúñ]{3,}(?:[óú]|aron|ieron|ió)\b/;

const PROPER_NOUN_RE = /\s[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,}/;

function isFactual(sentence: string): boolean {
  return (
    /\d/.test(sentence) ||
    PAST_ACTION_RE.test(sentence) ||
    SPORT_TERM_RE.test(sentence) ||
    (PROPER_NOUN_RE.test(sentence) && NUMBER_WORD_RE.test(sentence))
  );
}

// Futuro / próximos pasos.
const NEXT_RE =
  /\b(jugar[aá]|jugar[aá]n|disputar[aá]|disputar[aá]n|enfrentar[aá]|enfrentar[aá]n|recibir[aá]|visitar[aá]|volver[aá]|regresar[aá]|ser[aá] el|tendr[aá] lugar|est[aá] previsto|pr[oó]xim[oa]|la siguiente jornada|el s[aá]bado|el domingo|el lunes|el martes|el mi[eé]rcoles|el jueves|el viernes)\b/i;

// Contexto / antecedentes.
const CONTEXT_RE =
  /\b(desde|por primera vez|la temporada pasada|el a[nñ]o pasado|hist[oó]ric|acumula|suma|lleva|hab[íi]a|antes de|tras haber|en su carrera|en \d{4})\b/i;

// Aperturas y conectores del medio de origen: se eliminan para no calcar
// la estructura narrativa ajena.
const OPENER_RE =
  /^(sin embargo|no obstante|adem[aá]s|por su parte|asimismo|de hecho|en este sentido|en ese sentido|por otro lado|as[íi] las cosas|mientras tanto|cabe recordar|cabe destacar|lo cierto es que|pues bien|de esta manera|de esta forma|en definitiva|finalmente|por [uú]ltimo)[,:]?\s+/i;

const SOURCE_TAG_RE =
  /\b(seg[uú]n (?:inform[oó]\s+)?(?:el\s+|la\s+)?(?:diario|medio|portal|cadena)?\s?[A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ.\- ]{1,24}|de acuerdo con [A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ.\- ]{1,24})[,.]?\s*/g;

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function splitSentences(text: string): string[] {
  // Split outside quotations only: a full stop inside a statement must not
  // separate its opening quote from its attribution or closing quote.
  const chunks = text.replace(/\s+/g, " ").split(/(["“«][^"”»]*["”»])/g);
  const sentences: string[] = [];
  let current = "";
  for (let i = 0; i < chunks.length; i++) {
    if (i % 2) { current += chunks[i]; continue; }
    const parts = chunks[i]!.split(/(?<=[.!?…])\s+(?=[A-ZÁÉÍÓÚÑ¡¿"“])/);
    current += parts[0] ?? "";
    for (const part of parts.slice(1)) {
      if (current.trim()) sentences.push(current.trim());
      current = part;
    }
  }
  if (current.trim()) sentences.push(current.trim());
  return sentences;
}

/** Reescribe una oración con sintaxis propia sin alterar el hecho. */
function restructure(sentence: string): string {
  let s = sentence.replace(OPENER_RE, "").trim();
  const redacted = redactFactualSentence(s);
  if (redacted) return redacted;

  // Mueve la cláusula temporal/causal inicial al final: cambia la estructura
  // narrativa respecto del original sin tocar el dato.
  const lead = s.match(/^((?:tras|luego de|despu[eé]s de|pese a|a pesar de)\b[^,]{5,90}),\s+(.+)$/i);
  if (lead) {
    const tail = (lead[2] ?? "").replace(/\.$/, "");
    const initial = lead[1] ?? "";
    s = `${tail.charAt(0).toUpperCase()}${tail.slice(1)} ${initial.charAt(0).toLowerCase()}${initial.slice(1)}.`;
  }

  s = s
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .replace(/^[\-–—•·]+\s*/, "")
    .trim();

  if (!s) return "";
  s = s.charAt(0).toUpperCase() + s.slice(1);
  return /[.!?…"”]$/.test(s) ? s : `${s}.`;
}

export interface FactSet {
  lead: string[];
  body: string[];
  context: string[];
  next: string[];
  needsAttribution: boolean;
}

export function extractFacts(paragraphs: string[], title: string, description: string, complete = false): FactSet {
  const seen = new Set<string>();
  const lead: string[] = [];
  const body: string[] = [];
  const context: string[] = [];
  const next: string[] = [];
  let needsAttribution = false;

  const pool = [description, ...paragraphs].filter(Boolean);
  const titleTokens = new Set(norm(title).split(" ").filter((w) => w.length > 3));

  for (const para of pool) {
    for (const raw of splitSentences(para)) {
      if (raw.length < (complete ? 20 : 45) || (!complete && raw.length > 700)) continue;
      if (QUESTION_RE.test(raw)) continue;
      if (OPINION_RE.test(raw)) continue; // opinión de la fuente: fuera
      if (!isFactual(raw)) continue; // sin dato verificable: fuera

      const sentence = varyEditorialLanguage(restructure(raw), title);
      if (!sentence || sentence.length < (complete ? 20 : 45)) continue;
      if (hasBannedPhrases(sentence)) continue;

      const key = complete ? norm(sentence) : norm(sentence).slice(0, 90);
      if (!key || seen.has(key)) continue;
      seen.add(key);

      if (REPORTED_RE.test(sentence)) needsAttribution = true;

      const tokens = norm(sentence).split(" ");
      const onTopic = tokens.some((t) => titleTokens.has(t));

      if (NEXT_RE.test(sentence)) next.push(sentence);
      else if (CONTEXT_RE.test(sentence)) context.push(sentence);
      else if (onTopic && lead.length < 2) lead.push(sentence);
      else body.push(sentence);
    }
  }

  return { lead, body, context, next, needsAttribution };
}

function joinParagraph(sentences: string[]): string {
  return sentences.join(" ").replace(/\s+/g, " ").trim();
}

export interface ComposeInput {
  complete?: boolean;
  title: string;
  description: string;
  paragraphs: string[];
  sourceName?: string;
}

export interface ComposedArticle {
  headline: string;
  excerpt: string;
  paragraphs: string[];
}

/**
 * Construye la nota desde cero a partir de los hechos.
 * Devuelve null si no hay hechos suficientes (nunca rellena).
 */
export function composeFromFacts(input: ComposeInput): ComposedArticle | null {
  const facts = extractFacts(input.paragraphs, input.title, input.description, input.complete);
  const all = [...facts.lead, ...facts.body];
  if (facts.lead.length === 0 && all.length < 3) return null;

  const out: string[] = [];

  // ENTRADA: qué ocurrió y por qué importa.
  const entrada = facts.lead.length ? facts.lead : all.slice(0, 2);
  out.push(joinParagraph(entrada.slice(0, 2)));

  // DESARROLLO: hechos principales en bloques de 2 oraciones.
  const factKey = (s: string) => input.complete ? norm(s) : norm(s).slice(0, 90);
  const usedKeys = new Set(entrada.map(factKey));
  const rest = all.filter((s) => !usedKeys.has(factKey(s)));
  for (let i = 0; i < rest.length && (input.complete || out.length < 7); i += 2) {
    const chunk = joinParagraph(rest.slice(i, i + 2));
    if (chunk.length >= (input.complete ? 20 : 90)) out.push(chunk);
  }

  // Contexto y próximos pasos: conservar todos los hechos útiles, en su orden.
  for (const section of [facts.context, facts.next]) {
    const selected = input.complete ? section : section.slice(0, 2);
    for (let i = 0; i < selected.length; i += 2) {
      const paragraph = joinParagraph(selected.slice(i, i + 2));
      if (paragraph.length >= (input.complete ? 20 : 60)) out.push(paragraph);
    }
  }

  // Attribute every paragraph containing a statement or dependent reporting,
  // as well as the lead. A source credit elsewhere does not identify a quote.
  if (input.sourceName) {
    for (let i = 0; i < out.length; i++) {
      if ((i === 0 || /["“«]/.test(out[i]!) || REPORTED_RE.test(out[i]!)) &&
          !/de acuerdo con/i.test(out[i]!)) {
        out[i] = `De acuerdo con ${input.sourceName}, ${out[i]}`;
      }
    }
  }

  const paragraphs: string[] = [];
  for (const paragraph of out) {
    if (input.complete && paragraph.length < 60 && paragraphs.length) {
      paragraphs[paragraphs.length - 1] += ` ${paragraph}`;
    } else if (paragraph.length >= (input.complete ? 20 : 60)) {
      paragraphs.push(paragraph);
    }
  }
  if (paragraphs.length < 3) return null;

  const headline = buildHeadline(input.title, entrada[0] ?? paragraphs[0]!);
  const excerpt = buildExcerpt(paragraphs[0]!);

  return { headline, excerpt, paragraphs };
}

/** Titular propio: nunca la copia literal del titular de la fuente. */
export function buildHeadline(sourceTitle: string, leadSentence: string): string {
  const clean = polishHeadline(sourceTitle || "", 150);
  const fromLead = polishHeadline(leadSentence.replace(/\.$/, ""), 150);

  let headline = clean.length >= 25 ? clean : fromLead;

  // Si el titular coincide con el de la fuente, se reconstruye desde el hecho.
  if (norm(headline) === norm(clean) && fromLead && norm(fromLead) !== norm(clean)) {
    headline = fromLead;
  }

  return polishHeadline(headline, 150);
}

function buildExcerpt(firstParagraph: string): string {
  const sentences = splitSentences(firstParagraph);
  let out = "";
  for (const s of sentences) {
    if ((out + " " + s).trim().length > 220) break;
    out = `${out} ${s}`.trim();
  }
  return (out || firstParagraph.slice(0, 200)).trim();
}
