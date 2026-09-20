// Extractor sin IA. Baja el HTML del articulo, extrae parrafos reales,
// fusiona los cortos para llegar a 3-5 renglones (~200-450 chars) y
// devuelve entre 4 y 6 parrafos destacados ordenados naturalmente.

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const STOP = new Set([
  "the","and","for","with","that","this","from","have","been","will","una","uno",
  "los","las","del","por","con","para","como","pero","mas","sus","sin","sobre",
  "entre","cuando","mientras","tras","desde","hasta","esta","este","esto","esas",
  "esos","ese","esa","muy","fue","son","ser","han","hay","fueron","tambien",
  "porque","cada","todo","todos","todas","ya","si","no","el","la","de","en","a",
  "que","y","o","u","al","lo","le","les","se","nos","mi","tu","su","es",
]);

// Longitud objetivo por parrafo (3-5 renglones ~ 70-90 chars por renglon)
const TARGET_MIN = 220;
const TARGET_MAX = 520;
const HARD_MIN = 40;
const HARD_MAX = 900;

import { decodeHtmlEntities, filterOnTopic, stripSourceNoise } from "./content-quality";

function decodeEntities(s: string) {
  return decodeHtmlEntities(s);
}


function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<(figure|figcaption|aside|nav|header|footer|form)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const NOISE_RE = /^(suscr[ií]bete|comparte|copyright|todos los derechos|sigue|sigan|lea tambi[eé]n|leer m[aá]s|read more|advertisement|publicidad|foto:|imagen:|getty|reuters\b|ap photo|video:|en vivo:|mira tambi[eé]n|recomendado|relacionado)/i;

function isNoise(text: string): boolean {
  if (NOISE_RE.test(text)) return true;
  if (/cookies?|pol[ií]tica de privacidad|t[ée]rminos de servicio/i.test(text) && text.length < 240) return true;
  // Listas de tags, navegacion
  if (/^[A-Z][a-zA-ZáéíóúñÑ ]+( · | \| | > )/.test(text) && text.length < 160) return true;
  return false;
}

// Elimina menciones a la fuente original para que el texto suene propio.
const SOURCE_MENTION_RE = /\b(en|seg[uú]n|de acuerdo (?:a|con)|para|como reporta|informa|public[oó]|reporta|escribi[oó]|cit[oó])\s+(espn|reuters|ap|afp|bbc|sky\s*sports|marca|as\b|mundo\s*deportivo|sport\b|the\s+athletic|the\s+guardian|nyt|new\s+york\s+times|ole\b|tyc\s*sports|fox\s*sports|tudn|el\s+pa[ií]s|el\s+universal|record\b|mediotiempo|goal\.com|fifa\.com|uefa\.com)\b[,.\s]*/gi;
const SOURCE_PARENTHETICAL_RE = /\((?:fuente|v[ií]a|cr[eé]dito|foto)\s*:?[^)]+\)/gi;

function scrubSource(text: string): string {
  return text
    .replace(SOURCE_PARENTHETICAL_RE, " ")
    .replace(SOURCE_MENTION_RE, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function extractParagraphs(html: string): string[] {
  const scopes: string[] = [];
  const articleMatch = html.match(/<article[\s\S]*?<\/article>/i);
  if (articleMatch) scopes.push(articleMatch[0]);
  const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
  if (mainMatch) scopes.push(mainMatch[0]);
  scopes.push(html); // fallback: muchos sitios no usan <article>

  const raw: string[] = [];
  const seenP = new Set<string>();
  for (const scope of scopes) {
    for (const m of scope.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
      let text = decodeEntities(stripTags(m[1] ?? "")).trim();
      text = scrubSource(text);
      if (text.length < HARD_MIN || text.length > HARD_MAX) continue;
      if (isNoise(text)) continue;
      const k = text.slice(0, 90).toLowerCase();
      if (seenP.has(k)) continue;
      seenP.add(k);
      raw.push(text);
      if (raw.length >= 80) break;
    }
    if (raw.length >= 8) break;
  }

  // Fusionar parrafos cortos consecutivos para alcanzar 3-5 renglones
  const merged: string[] = [];
  let buf = "";
  for (const p of raw) {
    if (!buf) {
      buf = p;
    } else if (buf.length < TARGET_MIN) {
      buf = `${buf} ${p}`.replace(/\s+/g, " ").trim();
    } else {
      merged.push(buf);
      buf = p;
    }
    if (buf.length >= TARGET_MAX) {
      merged.push(buf);
      buf = "";
    }
  }
  if (buf && buf.length >= HARD_MIN) merged.push(buf);

  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of merged) {
    const key = p.slice(0, 90).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out;
}

/** Cuerpo del artículo declarado en JSON-LD (`articleBody`). */
function extractJsonLdBody(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/"articleBody"\s*:\s*"((?:[^"\\]|\\.)*)"/g)) {
    let body = "";
    try {
      body = JSON.parse(`"${m[1]}"`) as string;
    } catch {
      continue;
    }
    body = decodeEntities(stripTags(body.replace(/\\n/g, "\n")));
    const chunks = body.split(/\n{1,}/).map((s) => s.trim()).filter(Boolean);
    const pieces = chunks.length > 1 ? chunks : splitIntoChunks(body);
    for (const piece of pieces) {
      const text = scrubSource(piece);
      if (text.length < HARD_MIN || text.length > HARD_MAX) continue;
      if (isNoise(text)) continue;
      out.push(text);
      if (out.length >= 12) return out;
    }
  }
  return out;
}

/** Agrupa un texto corrido en párrafos de ~3 frases. */
function splitIntoChunks(text: string): string[] {
  const sentences = text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¡¿"“])/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: string[] = [];
  let buf = "";
  for (const s of sentences) {
    buf = buf ? `${buf} ${s}` : s;
    if (buf.length >= TARGET_MIN) {
      out.push(buf);
      buf = "";
    }
  }
  if (buf.length >= HARD_MIN) out.push(buf);
  return out;
}

function tokenize(text: string): string[] {

  return (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .match(/[a-z0-9]{4,}/g) ?? []
  ).filter((w) => !STOP.has(w));
}

interface SummaryResult {
  paragraphs: string[];
  wordCount: number;
}

export async function fetchAndSummarize(
  url: string,
  opts: { title?: string; description?: string; minParagraphs?: number; maxParagraphs?: number } = {},
): Promise<SummaryResult | null> {
  try {
    const res = await fetch(url, {
      redirect: "follow",
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
      },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 800_000);
    // Limpieza en el momento de la ingesta: entidades, embeds de redes,
    // créditos de agencia y barra de metadata del medio de origen.
    let cleaned = extractParagraphs(html)
      .map((p) => stripSourceNoise(decodeHtmlEntities(p)))
      .filter((p) => p.length > 60);
    // Respaldo: muchos medios entregan el cuerpo sólo en JSON-LD (articleBody).
    if (cleaned.length < (opts.minParagraphs ?? 4)) {
      const fromJsonLd = extractJsonLdBody(html)
        .map((p) => stripSourceNoise(decodeHtmlEntities(p)))
        .filter((p) => p.length > 60);
      const seen = new Set(cleaned.map((p) => p.slice(0, 80).toLowerCase()));
      for (const p of fromJsonLd) {
        const k = p.slice(0, 80).toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        cleaned.push(p);
      }
    }
    // Sólo párrafos del MISMO tema: fuera navegación y teasers de otras notas.
    const paragraphs = filterOnTopic(opts.title ?? "", opts.description ?? "", cleaned);
    if (paragraphs.length < 2) return null;



    const min = opts.minParagraphs ?? 4;
    const max = opts.maxParagraphs ?? 6;

    // Frecuencia de keywords en titulo + descripcion + cuerpo
    const freq = new Map<string, number>();
    const corpus = `${opts.title ?? ""} ${opts.description ?? ""} ${paragraphs.join(" ")}`;
    for (const w of tokenize(corpus)) freq.set(w, (freq.get(w) ?? 0) + 1);

    // Boost a tokens del titulo (mas peso a parrafos que mencionan el tema)
    const titleTokens = new Set(tokenize(opts.title ?? ""));

    const scored = paragraphs.map((p, idx) => {
      const toks = tokenize(p);
      if (toks.length === 0) return { p, idx, score: 0 };
      let base = 0;
      for (const t of toks) {
        const f = freq.get(t) ?? 0;
        base += f * (titleTokens.has(t) ? 1.8 : 1);
      }
      base = base / Math.sqrt(toks.length);
      // Bonus posicion: los primeros 8 tienen peso decreciente
      const positionBonus = idx < 8 ? (8 - idx) * 0.9 : 0;
      // Bonus longitud objetivo
      const lenBonus = p.length >= TARGET_MIN && p.length <= TARGET_MAX ? 2.5 : 0;
      return { p, idx, score: base + positionBonus + lenBonus };
    });

    scored.sort((a, b) => b.score - a.score);
    const picked = scored.slice(0, Math.min(max, paragraphs.length));
    if (picked.length < min) {
      // Si no llegamos al minimo, completar con los siguientes en orden original
      const usedIdx = new Set(picked.map((x) => x.idx));
      for (let i = 0; i < paragraphs.length && picked.length < min; i++) {
        if (!usedIdx.has(i)) picked.push({ p: paragraphs[i]!, idx: i, score: 0 });
      }
    }
    if (picked.length < min) return null;

    picked.sort((a, b) => a.idx - b.idx);
    const out = picked.map((x) => x.p);
    const wordCount = out.join(" ").split(/\s+/).filter(Boolean).length;
    if (wordCount < 150) return null;
    return { paragraphs: out, wordCount };
  } catch {
    return null;
  }
}
