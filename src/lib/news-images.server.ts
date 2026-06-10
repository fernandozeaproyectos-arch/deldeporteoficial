const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const BLOCKED_ARTICLE_HOST =
  /(consent|privacy|cookie|doubleclick|googletagmanager|scorecardresearch|gstatic|google\.com|facebook\.com|paypal)/i;

const BLOCKED_IMAGE_HOST =
  /(^|\.)(xhcdn\.com|pinimg\.com|pinterest\.|ytimg\.com|youtube\.com|m\.media-amazon\.com|amazon\.com|wallpapercave\.com|clipart-library\.com|decalboy\.com|wixmp\.com|vecteezy\.com|images\.unsplash\.com|upload\.wikimedia\.org|c8\.alamy\.com|live\.staticflickr\.com|flickr\.com|shaphub\.com|charlesrussellspeechlys\.com|newcastle-hospitals\.nhs\.uk|anitahealthy\.com|eadbox\.com|agenciapressnoticias\.com|thumb-lvlt\.xhcdn\.com)$/i;

const BLOCKED_IMAGE_TEXT =
  /(porn|sex|nsfw|redtube|xvideos|xnxx|youjizz|logo|icon|avatar|sprite|placeholder|default[-_]?image|blank|poster|wallpaper|template|planner|worksheet|course\/logo|thumbnail|thumb-lvlt|oardefault|sddefault|mqdefault|hqdefault|sticker|vector|illustration|mockup|favicon)/i;

function decodeEntities(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

export function sanitizeArticleImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;

  try {
    const parsed = new URL(url);
    const fingerprint = `${parsed.hostname}${parsed.pathname}${parsed.search}`.toLowerCase();

    if (!/^https?:$/.test(parsed.protocol)) return null;
    if (BLOCKED_IMAGE_HOST.test(parsed.hostname)) return null;
    if (BLOCKED_IMAGE_TEXT.test(fingerprint)) return null;
    if (/\.(svg|gif)(\?|$)/i.test(parsed.pathname)) return null;

    return parsed.toString();
  } catch {
    return null;
  }
}

export function needsArticleImageRefresh(url: string | null | undefined) {
  return !sanitizeArticleImageUrl(url);
}

export function titleToImageQuery(title: string, category?: string) {
  let query = title
    .replace(/[¡!¿?"'“”‘’«»:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (category === "formula-1" && !/\b(formula 1|f1|grand prix|gran premio)\b/i.test(query)) {
    query += " Formula 1";
  }

  if (category === "mundial-2026" && !/\b(mundial|world cup|copa del mundo|2026)\b/i.test(query)) {
    query += " World Cup 2026";
  }

  if (category === "futbol" && !/\b(futbol|football|soccer|liga|premier|serie a|bundesliga)\b/i.test(query)) {
    query += " football";
  }

  return query.slice(0, 140);
}

async function bingNewsRaw(query: string): Promise<Array<{ title: string; link: string; description: string }>> {
  const url = `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss&setlang=es`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": BROWSER_UA, "Accept-Language": "es-ES,es;q=0.9,en;q=0.8" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
    const seen = new Set<string>();
    const out: Array<{ title: string; link: string; description: string }> = [];
    for (const match of items) {
      const block = match[1]!;
      const link = decodeEntities(block.match(/<link>([^<]+)<\/link>/)?.[1] ?? "");
      const title = decodeEntities(
        (block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/)?.[1] ?? "").trim(),
      );
      const description = decodeEntities(
        (block.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/)?.[1] ?? "")
          .replace(/<[^>]+>/g, "")
          .trim(),
      );
      if (!/^https?:\/\//.test(link) || seen.has(link)) continue;
      seen.add(link);
      out.push({ title, link, description });
    }
    return out;
  } catch {
    return [];
  }
}

async function bingNewsLinks(query: string): Promise<string[]> {
  return (await bingNewsRaw(query)).map((i) => i.link);
}

async function extractOgImage(articleUrl: string): Promise<string | null> {
  try {
    const res = await fetch(articleUrl, {
      redirect: "follow",
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return null;

    const finalHost = new URL(res.url).hostname;
    if (BLOCKED_ARTICLE_HOST.test(finalHost)) return null;

    const html = (await res.text()).slice(0, 220_000);
    const patterns = [
      /<meta[^>]+property=["']og:image:secure_url["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
      /<meta[^>]+name=["']twitter:image:src["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    ];

    const candidates: string[] = [];
    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match?.[1]) candidates.push(decodeEntities(match[1]));
    }

    for (let candidate of candidates) {
      if (candidate.startsWith("//")) candidate = `https:${candidate}`;
      if (candidate.startsWith("/")) candidate = new URL(candidate, res.url).toString();
      const safe = sanitizeArticleImageUrl(candidate);
      if (safe) return safe;
    }

    return null;
  } catch {
    return null;
  }
}

export async function findRealNewsImage(query: string): Promise<string | null> {
  const year = new Date().getFullYear();
  const clean = titleToImageQuery(query);
  const queries = [clean, `${clean} ${year}`, `${clean} latest`];

  for (const current of queries) {
    const links = await bingNewsLinks(current);
    for (const link of links.slice(0, 8)) {
      const image = await extractOgImage(link);
      if (image) return image;
    }
  }

  return null;
}

export interface RealNewsItem {
  title: string;
  description: string;
  link: string;
  image: string;
  source: string;
}

export async function fetchRealNewsItems(query: string, max = 5): Promise<RealNewsItem[]> {
  const items = await bingNewsRaw(query);
  const out: RealNewsItem[] = [];
  for (const item of items.slice(0, 12)) {
    if (out.length >= max) break;
    const image = await extractOgImage(item.link);
    if (!image) continue;
    let source = "";
    try { source = new URL(item.link).hostname.replace(/^www\./, ""); } catch { /* noop */ }
    out.push({ title: item.title, description: item.description, link: item.link, image, source });
  }
  return out;
}
