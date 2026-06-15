// Extrae el cuerpo real de un articulo de noticias y arma un resumen
// extractivo (sin IA): elige las frases mas representativas por frecuencia
// de keywords y las reordena en 2-3 parrafos.

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const STOP = new Set([
  "the","and","for","with","that","this","from","have","been","will","una","uno",
  "los","las","del","por","con","para","como","pero","mas","sus","sin","sobre",
  "entre","cuando","mientras","tras","desde","hasta","esta","este","esto","esas",
  "esos","ese","esa","muy","fue","son","ser","han","hay","fue","fueron","tambien",
  "porque","cada","todo","todos","todas","ya","si","no","el","la","de","en","a",
  "que","y","o","u","al","lo","le","les","se","nos","mi","tu","su","es",
]);

function decodeEntities(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractParagraphs(html: string): string[] {
  // Prefer article / main containers
  let scope = html;
  const articleMatch = html.match(/<article[\s\S]*?<\/article>/i);
  if (articleMatch) scope = articleMatch[0];
  else {
    const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
    if (mainMatch) scope = mainMatch[0];
  }

  const paragraphs: string[] = [];
  for (const m of scope.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
    const text = decodeEntities(stripTags(m[1] ?? ""));
    if (text.length < 40) continue;
    // Drop boilerplate
    if (/^(suscr[ií]bete|comparte|copyright|todos los derechos|sigue|sigan|lea tambi[eé]n|leer m[aá]s|read more|advertisement|publicidad)/i.test(text)) continue;
    if (/cookies?|privacidad|t[ée]rminos de servicio/i.test(text) && text.length < 160) continue;
    paragraphs.push(text);
    if (paragraphs.length >= 30) break;
  }
  return paragraphs;
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¡¿"'])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 30 && s.length <= 280)
    .filter((s) => !SOURCE_MENTION.test(s));
}

// Cualquier frase que mencione un medio/fuente externa se descarta para
// que el resumen no atribuya nada a terceros.
const SOURCE_MENTION =
  /\b(espn|espn ?deportes|reuters|associated press|\bap\b|afp|efe|bbc|sky ?sports|marca|diario as|\bas\b|mundo deportivo|sport\.es|the athletic|the guardian|new york times|nytimes|washington post|cnn|fox sports|tyc sports|ole|clarin|infobae|globo|gazzetta|l'equipe|kicker|tudn|univision|telemundo|record|mediotiempo|goal\.com|fifa\.com|seg[uú]n (informa|reporta|public[oó]|cita)|inform[oó] |reporta |public[oó] |de acuerdo con|cit[oó])\b/i;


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
  paragraphs: string[]; // 2-3 parrafos cortos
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
    const html = (await res.text()).slice(0, 500_000);
    const paragraphs = extractParagraphs(html);
    if (paragraphs.length === 0) return null;

    // Recolectar frases candidatas
    const allSentences: string[] = [];
    for (const p of paragraphs.slice(0, 20)) {
      for (const s of splitSentences(p)) allSentences.push(s);
    }
    if (allSentences.length === 0) return null;

    // Frecuencia de palabras en todo el cuerpo + titulo/desc
    const freq = new Map<string, number>();
    const corpus = `${opts.title ?? ""} ${opts.description ?? ""} ${paragraphs.join(" ")}`;
    for (const w of tokenize(corpus)) freq.set(w, (freq.get(w) ?? 0) + 1);

    // Score: suma de frecuencia de tokens normalizada por longitud + bonus por posicion
    const scored = allSentences.map((s, idx) => {
      const toks = tokenize(s);
      if (toks.length === 0) return { s, score: 0, idx };
      const base = toks.reduce((acc, t) => acc + (freq.get(t) ?? 0), 0) / Math.sqrt(toks.length);
      const positionBonus = idx < 6 ? (6 - idx) * 0.4 : 0;
      return { s, score: base + positionBonus, idx };
    });

    // Dedupe por overlap fuerte (evita repetir misma idea)
    scored.sort((a, b) => b.score - a.score);
    const picked: typeof scored = [];
    for (const cand of scored) {
      const candTokens = new Set(tokenize(cand.s));
      let overlap = false;
      for (const prev of picked) {
        const prevTokens = new Set(tokenize(prev.s));
        let inter = 0;
        candTokens.forEach((t) => { if (prevTokens.has(t)) inter += 1; });
        const ratio = inter / Math.max(1, Math.min(candTokens.size, prevTokens.size));
        if (ratio > 0.55) { overlap = true; break; }
      }
      if (!overlap) picked.push(cand);
      if (picked.length >= 6) break;
    }

    // Reordenar por aparicion original (lectura natural)
    picked.sort((a, b) => a.idx - b.idx);
    if (picked.length < 2) return null;

    // Agrupar en parrafos (2 frases por parrafo aprox)
    const target = Math.max(opts.minParagraphs ?? 2, Math.min(opts.maxParagraphs ?? 3, Math.ceil(picked.length / 2)));
    const perPara = Math.ceil(picked.length / target);
    const grouped: string[] = [];
    for (let i = 0; i < picked.length; i += perPara) {
      grouped.push(picked.slice(i, i + perPara).map((p) => p.s).join(" "));
    }

    const wordCount = grouped.join(" ").split(/\s+/).filter(Boolean).length;
    if (wordCount < 60) return null;

    return { paragraphs: grouped.slice(0, opts.maxParagraphs ?? 3), wordCount };
  } catch {
    return null;
  }
}
