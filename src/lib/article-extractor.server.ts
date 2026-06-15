// Extrae el cuerpo real de un articulo y selecciona 3-4 parrafos
// destacados (sin reescribir, sin IA) usando frecuencia de keywords +
// bonus de posicion. Devuelve los parrafos tal cual aparecen en la fuente.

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
  let scope = html;
  const articleMatch = html.match(/<article[\s\S]*?<\/article>/i);
  if (articleMatch) scope = articleMatch[0];
  else {
    const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
    if (mainMatch) scope = mainMatch[0];
  }

  const paragraphs: string[] = [];
  const seen = new Set<string>();
  for (const m of scope.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
    const text = decodeEntities(stripTags(m[1] ?? ""));
    if (text.length < 60 || text.length > 900) continue;
    if (/^(suscr[ií]bete|comparte|copyright|todos los derechos|sigue|sigan|lea tambi[eé]n|leer m[aá]s|read more|advertisement|publicidad|foto:|imagen:|getty)/i.test(text)) continue;
    if (/cookies?|privacidad|t[ée]rminos de servicio/i.test(text) && text.length < 200) continue;
    const key = text.slice(0, 80).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    paragraphs.push(text);
    if (paragraphs.length >= 25) break;
  }
  return paragraphs;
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
    const html = (await res.text()).slice(0, 600_000);
    const paragraphs = extractParagraphs(html);
    if (paragraphs.length < 2) return null;

    // Frecuencia global de keywords
    const freq = new Map<string, number>();
    const corpus = `${opts.title ?? ""} ${opts.description ?? ""} ${paragraphs.join(" ")}`;
    for (const w of tokenize(corpus)) freq.set(w, (freq.get(w) ?? 0) + 1);

    const max = opts.maxParagraphs ?? 4;
    const min = opts.minParagraphs ?? 3;

    // Score por parrafo: suma de freq de tokens / sqrt(longitud) + bonus posicion
    const scored = paragraphs.map((p, idx) => {
      const toks = tokenize(p);
      if (toks.length === 0) return { p, idx, score: 0 };
      const base = toks.reduce((acc, t) => acc + (freq.get(t) ?? 0), 0) / Math.sqrt(toks.length);
      const positionBonus = idx < 5 ? (5 - idx) * 1.2 : 0;
      return { p, idx, score: base + positionBonus };
    });

    scored.sort((a, b) => b.score - a.score);
    const picked = scored.slice(0, max);
    if (picked.length < min) return null;

    // Reordenar segun aparicion original para lectura natural
    picked.sort((a, b) => a.idx - b.idx);
    const out = picked.map((x) => x.p);
    const wordCount = out.join(" ").split(/\s+/).filter(Boolean).length;
    if (wordCount < 80) return null;
    return { paragraphs: out, wordCount };
  } catch {
    return null;
  }
}
