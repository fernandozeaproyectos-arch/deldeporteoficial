import { splitArticleSentences } from "./article-sentences";
import { uniqueFactualParagraphs, hasExactRepeatedSentences } from "./rss-text";
// =====================================================================
// MOTOR DE REDACCIÓN SIN IA — enfoque "material real"
//
// Filosofía (misma que sinergiaempresarial.mx y glamouryestilo.com):
//   • CERO frases de relleno, muletillas, aperturas o cierres de plantilla.
//   • El cuerpo de la nota se construye EXCLUSIVAMENTE con hechos reales
//     extraídos del material de origen (párrafos del artículo + descripción).
//   • Si no hay material suficiente, NO se publica (devuelve null) en vez de
//     rellenar con texto genérico que no corresponde a la noticia.
//   • Limpieza editorial: deduplicación semántica, eliminación de párrafos
//     contenidos en otros, borrado de ruido (cookies, newsletters, créditos).
// =====================================================================

import {
  sanitizeText,
  dedupeSimilar,
  dedupeSentences,
  hasHtmlArtifacts,
  hasRepeatedSentences,
  filterOnTopic,
  detectTopicDrift,
  polishHeadline,
  publicationLanguageReason,
} from "./content-quality";
import { composeFromFacts, hasBannedPhrases } from "./news-facts.server";

type LiveEventType = "goal" | "red_card" | "penalty" | "var" | "kickoff" | "fulltime";

interface SourceArticleInput {
  layout?: "complete";
  title: string;
  description?: string;
  extractedParagraphs?: string[];
  /** Medio de origen, para atribuir explícitamente lo que sólo él sostiene. */
  sourceName?: string;
}

interface LiveArticleInput {
  eventType: LiveEventType;
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  clock?: string;
  scorer?: string;
  extra?: string;
}

interface WrittenArticle {
  title: string;
  excerpt: string;
  content: string;
}

// Forma de la nota. Párrafos de longitud periodística real, sin padding.
export const PARAGRAPH_MIN_CHARS = 140;
export const PARAGRAPH_MAX_CHARS = 700;
export const ARTICLE_MIN_PARAGRAPHS = 3;
export const ARTICLE_MAX_PARAGRAPHS = 10;
// Mínimo de texto REAL para considerar publicable una nota.
export const ARTICLE_MIN_CHARS = 700;

// ---------------------------------------------------------------------
// LIMPIEZA
// ---------------------------------------------------------------------

const NOISE_RE =
  /(suscr[ií]bete|newsletter|acepta(r)? cookies|pol[ií]tica de privacidad|derechos reservados|todos los derechos|s[íi]guenos|comparte esta|lee tambi[eé]n|te puede interesar|leer m[aá]s|advertisement|publicidad|descarga la app|reg[íi]strate gratis)/i;

const CREDIT_RE = /\((?:foto|imagen|cr[eé]dito|v[ií]a|fuente)\s*:?[^)]{0,60}\)/gi;

export function cleanText(text: string): string {
  return sanitizeText(text)
    .replace(CREDIT_RE, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:!?])/g, "$1")
    .replace(/^[\s·•\-–—]+/, "")
    .trim();
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const splitSentences = splitArticleSentences;

function trimTo(text: string, max: number): string {
  const clean = cleanText(text);
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max);
  const lastSpace = slice.lastIndexOf(" ");
  return (lastSpace > max * 0.5 ? slice.slice(0, lastSpace) : slice).replace(/[.,;:!?\-–—]+$/, "") + "…";
}

function endWithStop(text: string): string {
  const t = cleanText(text);
  if (!t) return "";
  return /[.!?…"”]$/.test(t) ? t : `${t}.`;
}

function totalChars(paragraphs: string[]): number {
  return paragraphs.reduce((n, p) => n + p.length, 0);
}

// ---------------------------------------------------------------------
// COMPACTACIÓN: dedupe exacto, dedupe por prefijo y eliminación de
// párrafos que son subcadena de otro más largo (redundancia real).
// ---------------------------------------------------------------------
function compactParagraphs(paragraphs: string[]): string[] {
  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const raw of paragraphs) {
    const p = dedupeSentences(cleanText(raw));
    if (p.length < 60) continue;
    if (NOISE_RE.test(p) && p.length < 260) continue;
    const key = normalize(p).slice(0, 160);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    cleaned.push(p);
  }


  const out: string[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const a = normalize(cleaned[i]!);
    let isSub = false;
    for (let j = 0; j < cleaned.length; j++) {
      if (i === j) continue;
      const b = normalize(cleaned[j]!);
      if (b.length > a.length + 20 && b.includes(a.slice(0, Math.min(120, a.length)))) {
        isSub = true;
        break;
      }
    }
    if (!isSub) out.push(cleaned[i]!);
  }
  return out;
}

// Divide un párrafo demasiado largo en dos por frontera de oración.
function splitLong(paragraph: string): string[] {
  if (paragraph.length <= PARAGRAPH_MAX_CHARS) return [paragraph];
  const sentences = splitSentences(paragraph);
  const chunks: string[] = [];
  let buf = "";
  for (const s of sentences) {
    if (buf && (buf + " " + s).length > PARAGRAPH_MAX_CHARS) {
      chunks.push(buf);
      buf = s;
    } else {
      buf = buf ? `${buf} ${s}` : s;
    }
  }
  if (buf) chunks.push(buf);
  return chunks.length > 0 ? chunks : [paragraph.slice(0, PARAGRAPH_MAX_CHARS)];
}

// ---------------------------------------------------------------------
// FORMA: fusiona cortos, parte largos, deduplica. NUNCA inventa texto.
// ---------------------------------------------------------------------
export function enforceArticleShape(paragraphs: string[], _seed = "seed"): string[] {
  const compact = compactParagraphs(paragraphs);

  // Fusiona párrafos demasiado cortos con el siguiente (evita frases sueltas).
  const merged: string[] = [];
  let buf = "";
  for (const p of compact) {
    if (!buf) {
      buf = p;
    } else if (buf.length < PARAGRAPH_MIN_CHARS) {
      buf = cleanText(`${endWithStop(buf)} ${p}`);
    } else {
      merged.push(buf);
      buf = p;
    }
  }
  if (buf) {
    if (buf.length < PARAGRAPH_MIN_CHARS && merged.length > 0) {
      merged[merged.length - 1] = cleanText(`${endWithStop(merged[merged.length - 1]!)} ${buf}`);
    } else {
      merged.push(buf);
    }
  }

  const shaped: string[] = [];
  for (const p of merged) {
    for (const chunk of splitLong(p)) {
      const clean = endWithStop(chunk);
      if (clean.length >= 60) shaped.push(clean);
    }
  }

  return shaped.slice(0, ARTICLE_MAX_PARAGRAPHS);
}

export function validateArticleShape(content: string, topicText = "", mode?: "rss"): { ok: boolean; reason?: string } {
  const paragraphs = content
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length < ARTICLE_MIN_PARAGRAPHS) {
    return { ok: false, reason: `solo ${paragraphs.length} párrafos` };
  }
  const chars = totalChars(paragraphs);
  if (chars < (mode === "rss" ? 400 : ARTICLE_MIN_CHARS)) {
    return { ok: false, reason: `cuerpo corto (${chars} chars)` };
  }
  for (const [i, p] of paragraphs.entries()) {
    if (mode !== "rss" && p.length > PARAGRAPH_MAX_CHARS + 80) {
      return { ok: false, reason: `párrafo ${i + 1} largo (${p.length} chars)` };
    }
  }
  // Anti-repetición: ningún párrafo puede repetirse dentro de la misma nota.
  const keys = new Set<string>();
  for (const p of paragraphs) {
    const k = mode === "rss" ? normalize(p) : normalize(p).slice(0, 120);
    if (keys.has(k)) return { ok: false, reason: "párrafos repetidos" };
    keys.add(k);
  }
  const banned = hasBannedPhrases(content);
  if (banned) return { ok: false, reason: `frase de relleno prohibida (${banned})` };
  if (hasHtmlArtifacts(content)) return { ok: false, reason: "entidades HTML sin decodificar" };
  if ((mode === "rss" ? hasExactRepeatedSentences(content) : hasRepeatedSentences(content))) return { ok: false, reason: "frases repetidas dentro de la nota" };
  if (topicText) {
    const drift = detectTopicDrift(topicText, content);
    if (drift) return { ok: false, reason: drift };
  }
  return { ok: true };
}


// ---------------------------------------------------------------------
// API PÚBLICA
// ---------------------------------------------------------------------

export function writeSourceArticleWithoutAi(input: SourceArticleInput): WrittenArticle | null {
  const title = polishHeadline(cleanText(input.title), input.layout === "complete" ? Number.MAX_SAFE_INTEGER : 150);
  if (!title) return null;
  if (publicationLanguageReason(title, input.description ?? "", (input.extractedParagraphs ?? []).join("\n\n"))) return null;

  // ── RUTA PRINCIPAL: redacción propia a partir de HECHOS ────────────────
  // La fuente sólo aporta datos verificables; el texto se construye aquí.
  const composed = composeFromFacts({
    complete: input.layout === "complete",
    title,
    description: cleanText(input.description ?? ""),
    paragraphs: (input.extractedParagraphs ?? []).map(cleanText).filter(Boolean),
    sourceName: input.sourceName,
  });
  if (composed) {
    const sourceBody = composed.paragraphs.map(endWithStop);
    const body = input.layout === "complete"
      ? uniqueFactualParagraphs(sourceBody)
      : dedupeSimilar(sourceBody).slice(0, ARTICLE_MAX_PARAGRAPHS);
    const content = body.join("\n\n");
    const check = validateArticleShape(content, `${composed.headline} ${input.description ?? ""}`, input.layout ? "rss" : undefined);
    if (check.ok) {
      return {
        title: polishHeadline(composed.headline, input.layout === "complete" ? Number.MAX_SAFE_INTEGER : 150),
        excerpt: trimTo(composed.excerpt, 220),
        content,
      };
    }
  }
  return null;
}

// Redacción heredada (sólo referencia interna; ya no se usa para publicar).
export function writeSourceArticleLegacy(input: SourceArticleInput): WrittenArticle | null {
  const title = polishHeadline(cleanText(input.title), 150);
  if (!title) return null;

  const description = cleanText(input.description ?? "");
  // Sólo material que habla del mismo tema del titular: fuera navegación del
  // sitio de origen y teasers de otras noticias.
  const sourceParagraphs = dedupeSimilar(
    filterOnTopic(
      title,
      description,
      (input.extractedParagraphs ?? []).map(cleanText).filter(Boolean),
    ),
  );

  const material: string[] = [];

  // 1) Entradilla: la descripción real de la nota, si aporta algo distinto
  // al primer párrafo del cuerpo.
  const firstBody = sourceParagraphs[0] ?? "";
  const descKey = normalize(description).slice(0, 80);
  const bodyKey = normalize(firstBody).slice(0, 80);
  if (description.length >= 80 && descKey && descKey !== bodyKey && !normalize(firstBody).includes(descKey)) {
    material.push(description);
  }

  // 2) Cuerpo: material real del artículo de origen.
  material.push(...sourceParagraphs);

  // 3) Si falta cuerpo, se completa con oraciones reales de la descripción
  // (nunca con plantillas).
  if (totalChars(material) < ARTICLE_MIN_CHARS && description) {
    const sentences = splitSentences(description);
    for (let i = 0; i < sentences.length; i += 2) {
      const chunk = sentences.slice(i, i + 2).join(" ");
      if (chunk.length > 60) material.push(chunk);
      if (totalChars(material) >= ARTICLE_MIN_CHARS) break;
    }
  }

  const shaped = dedupeSimilar(enforceArticleShape(material, title));
  if (shaped.length < ARTICLE_MIN_PARAGRAPHS) return null;
  if (totalChars(shaped) < ARTICLE_MIN_CHARS) return null;

  const content = shaped.join("\n\n");
  // Red de seguridad final: si tras la limpieza el cuerpo sigue mezclando
  // temas o repitiendo frases, la nota NO se redacta.
  const shape = validateArticleShape(content, `${title} ${description}`);
  if (!shape.ok) return null;

  const excerpt = trimTo(dedupeSentences(description || shaped[0]!), 220);

  return { title, excerpt, content };
}


// ---------------------------------------------------------------------
// NOTAS EN VIVO: se redactan solo con datos verificables del partido.
// ---------------------------------------------------------------------
export function writeLiveMatchArticleWithoutAi(input: LiveArticleInput): WrittenArticle {
  const { homeName, awayName, homeScore, awayScore, clock, scorer, extra, eventType } = input;
  const score = `${homeName} ${homeScore}-${awayScore} ${awayName}`;
  const minute = clock ? `al minuto ${clock.replace(/'/g, "")}` : "";
  const leader =
    homeScore === awayScore
      ? "El marcador está igualado"
      : `${homeScore > awayScore ? homeName : awayName} va al frente por ${Math.abs(homeScore - awayScore)}`;

  const titles: Record<LiveEventType, string> = {
    goal: scorer ? `Gol de ${scorer}: ${score}` : `Gol en el partido: ${score}`,
    red_card: `Tarjeta roja en ${homeName} vs ${awayName}`,
    penalty: `Penal señalado en ${homeName} vs ${awayName}`,
    var: `Revisión del VAR en ${homeName} vs ${awayName}`,
    kickoff: `Arranca ${homeName} vs ${awayName}`,
    fulltime: `Final: ${score}`,
  };

  const leads: Record<LiveEventType, string> = {
    goal: `${scorer ? `${scorer} anotó` : "Cayó el gol"} ${minute} y el marcador quedó ${homeScore}-${awayScore} entre ${homeName} y ${awayName}.`,
    red_card: `El árbitro mostró tarjeta roja ${minute} en el duelo entre ${homeName} y ${awayName}, con el marcador ${homeScore}-${awayScore}.`,
    penalty: `El árbitro señaló penal ${minute} en ${homeName} vs ${awayName}. El marcador era ${homeScore}-${awayScore} en ese momento.`,
    var: `La jugada se detuvo ${minute} para una revisión del VAR en ${homeName} vs ${awayName}, con el marcador ${homeScore}-${awayScore}.`,
    kickoff: `${homeName} y ${awayName} iniciaron el partido. El marcador arranca ${homeScore}-${awayScore}.`,
    fulltime: `El partido entre ${homeName} y ${awayName} terminó ${homeScore}-${awayScore}.`,
  };

  const situation =
    eventType === "fulltime"
      ? `${leader}. El resultado final quedó registrado como ${score}.`
      : `${leader}${clock ? ` con el reloj en ${clock}` : ""}. El marcador se mantiene en ${score} tras la jugada.`;

  const paragraphs = [leads[eventType], situation];
  if (extra) paragraphs.push(cleanText(extra));

  const content = paragraphs.map(endWithStop).filter(Boolean).join("\n\n");

  return {
    title: polishHeadline(titles[eventType], 150),
    excerpt: trimTo(leads[eventType], 220),
    content,
  };
}
