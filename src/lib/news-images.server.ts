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
  if (url && /^\/api\/public\/(?:dispatch|media)\/[a-f0-9-]{36}$/.test(url)) return url;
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


  if (category === "futbol" && !/\b(futbol|football|soccer|liga|premier|serie a|bundesliga)\b/i.test(query)) {
    query += " football";
  }

  return query.slice(0, 140);
}

/**
 * Los RSS de Bing y Google News envuelven la nota original en un enlace de
 * redirección (`apiclick.aspx?...&url=<original>`). Guardar ese enlace como
 * fuente hacía que TODAS las notas automáticas fueran rechazadas por el filtro
 * editorial. Aquí se recupera la URL original del medio.
 */
export const SEARCH_ENGINE_HOST =
  /(^|\.)(bing\.com|google\.[a-z.]+|news\.google\.com|duckduckgo\.com|yahoo\.com|msn\.com|search\.marcia\.com)$/i;

/** ¿El host es un buscador/agregador y no el medio original? */
export function isSearchEngineHost(url: string): boolean {
  try {
    return SEARCH_ENGINE_HOST.test(new URL(url).hostname);
  } catch {
    return true;
  }
}

export function unwrapSourceLink(raw: string): string {
  let link = String(raw ?? "").replace(/&amp;/g, "&").trim();
  for (let i = 0; i < 4; i += 1) {
    try {
      const u = new URL(link);
      if (!SEARCH_ENGINE_HOST.test(u.hostname)) break;
      const target =
        u.searchParams.get("url") ??
        u.searchParams.get("u") ??
        u.searchParams.get("q") ??
        u.searchParams.get("target");
      if (!target) break;
      const decoded = decodeURIComponent(target);
      if (!/^https?:\/\//i.test(decoded)) break;
      link = decoded;
    } catch {
      break;
    }
  }
  return link;
}


async function fetchRssItems(
  url: string,
  signal?: AbortSignal,
): Promise<Array<{ title: string; link: string; description: string; publishedAt?: string }>> {
  try {
    const res = await fetch(url, {
      redirect: "follow",
      headers: { "User-Agent": BROWSER_UA, "Accept-Language": "es-ES,es;q=0.9,en;q=0.8" },
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(8000)]) : AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
    const seen = new Set<string>();
    const out: Array<{ title: string; link: string; description: string; publishedAt?: string }> = [];
    for (const match of items) {
      const block = match[1]!;
      const link = unwrapSourceLink(decodeEntities(block.match(/<link>([^<]+)<\/link>/)?.[1] ?? ""));
      const title = decodeEntities(
        (block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/)?.[1] ?? "").trim(),
      );
      const description = decodeEntities(
        (block.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/)?.[1] ?? "")
          .replace(/<[^>]+>/g, "")
          .trim(),
      );
      const rawDate = (
        block.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1] ??
        block.match(/<dc:date>([^<]+)<\/dc:date>/)?.[1] ??
        ""
      ).trim();
      const parsed = rawDate ? Date.parse(rawDate) : NaN;
      const publishedAt = Number.isFinite(parsed) ? new Date(parsed).toISOString() : undefined;
      if (!/^https?:\/\//.test(link) || seen.has(link)) continue;
      seen.add(link);
      out.push({ title, link, description, publishedAt });
    }
    return out;
  } catch {
    return [];
  }

}

async function bingNewsRaw(
  query: string,
  signal?: AbortSignal,
): Promise<Array<{ title: string; link: string; description: string; publishedAt?: string }>> {
  const bing = await fetchRssItems(
    `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss&setlang=es`, signal,
  );
  if (bing.length > 0 || signal?.aborted) return bing;
  // Fallback: Google News RSS (links son redirects a la fuente real,
  // extractOgImage los sigue con redirect: 'follow').
  return fetchRssItems(
    `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=es-419&gl=MX&ceid=MX:es-419`, signal,
  );
}

async function bingNewsLinks(query: string): Promise<string[]> {
  return (await bingNewsRaw(query)).map((i) => i.link);
}

/**
 * Descarga la nota y devuelve la URL FINAL (tras redirecciones: así se
 * resuelven los envoltorios de Bing/Google News) junto con su og:image.
 */
export async function fetchArticleMeta(
  articleUrl: string,
  signal?: AbortSignal,
): Promise<{ finalUrl: string; image: string | null } | null> {
  try {
    const res = await fetch(articleUrl, {
      redirect: "follow",
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
      },
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(8000)]) : AbortSignal.timeout(8000),
    });

    if (!res.ok) return null;

    const finalUrl = unwrapSourceLink(res.url || articleUrl);
    const finalHost = new URL(finalUrl).hostname;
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

    // Enlace canónico del medio, si lo declara (mejor que la URL final).
    const canonical = html.match(
      /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i,
    )?.[1];
    let resolved = finalUrl;
    if (canonical && /^https?:\/\//i.test(canonical) && !isSearchEngineHost(canonical)) {
      resolved = decodeEntities(canonical);
    }

    for (let candidate of candidates) {
      if (candidate.startsWith("//")) candidate = `https:${candidate}`;
      if (candidate.startsWith("/")) candidate = new URL(candidate, res.url).toString();
      const safe = sanitizeArticleImageUrl(candidate);
      if (safe) return { finalUrl: resolved, image: safe };
    }

    return { finalUrl: resolved, image: null };
  } catch {
    return null;
  }
}

async function extractOgImage(articleUrl: string): Promise<string | null> {
  return (await fetchArticleMeta(articleUrl))?.image ?? null;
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
  /** Original feed body only; an empty string disables fallback for saved reviews. */
  feedDescription?: string;
  reviewId?: string;
  reviewSlug?: string;
  reviewUpdatedAt?: string | null;
  title: string;
  description: string;
  link: string;
  image: string;
  source: string;
  /** Fecha de publicacion de la fuente original (ISO), si la expone. */
  publishedAt?: string;
}

// Whitelist de fuentes oficiales / medios deportivos verificados.
// Solo de aqui sale info deportiva verificada.
export const OFFICIAL_SOURCES = [
  "fifa.com",
  "es.fifa.com",
  "conmebol.com",
  "uefa.com",
  "es.uefa.com",
  "concacaf.com",
  "the-afc.com",
  "cafonline.com",
  "oceaniafootball.com",
  "espn.com",
  "espndeportes.com",
  "espnfc.com",
  "espn.com.mx",
  "espn.com.ar",
  "marca.com",
  "as.com",
  "mundodeportivo.com",
  "sport.es",
  "abc.es",
  "elpais.com",
  "reuters.com",
  "apnews.com",
  "bbc.com",
  "bbc.co.uk",
  "skysports.com",
  "goal.com",
  "foxsports.com",
  "foxdeportes.com",
  "tycsports.com",
  "ole.com.ar",
  "ole.com",
  "clarin.com",
  "lanacion.com.ar",
  "mediotiempo.com",
  "record.com.mx",
  "eluniversal.com.mx",
  "milenio.com",
  "tudn.com",
  "univision.com",
  "telemundodeportes.com",
  "claroSports.com".toLowerCase(),
  "claroSports.com.mx".toLowerCase(),
  "depor.com",
  "rpp.pe",
  "elcomercio.pe",
  "infobae.com",
  "globoesporte.globo.com",
  "ge.globo.com",
  "lequipe.fr",
  "kicker.de",
  "gazzetta.it",
  "tuttosport.com",
];

function isOfficialSource(host: string): boolean {
  const h = host.toLowerCase().replace(/^www\./, "");
  return OFFICIAL_SOURCES.some((src) => h === src || h.endsWith("." + src));
}

export async function fetchRealNewsItems(
  query: string,
  max = 5,
  opts: { officialOnly?: boolean; signal?: AbortSignal } = {},
): Promise<RealNewsItem[]> {
  const items = await bingNewsRaw(query, opts.signal);
  const out: RealNewsItem[] = [];
  for (const item of items.slice(0, 18)) {
    if (out.length >= max || opts.signal?.aborted) break;
    // La URL final del medio: si el feed entregó un envoltorio de buscador,
    // se resuelve siguiendo la redirección antes de seguir gastando trabajo.
    const meta = await fetchArticleMeta(item.link, opts.signal);
    if (!meta) continue;
    const link = meta.finalUrl;
    if (isSearchEngineHost(link)) continue;
    let host = "";
    try { host = new URL(link).hostname; } catch { continue; }
    if (opts.officialOnly && !isOfficialSource(host)) continue;
    const image = meta.image;
    if (!image) continue;
    // El og:image tambien tiene que venir de un host oficial / del mismo dominio del articulo.
    // Si la imagen viene de un CDN externo y el articulo no es oficial, descartamos.
    let imgHost = "";
    try { imgHost = new URL(image).hostname; } catch { /* noop */ }
    if (opts.officialOnly) {
      const articleOk = isOfficialSource(host);
      const imgOk = isOfficialSource(imgHost) || imgHost.endsWith(host.replace(/^www\./, ""));
      if (!articleOk || !imgOk) continue;
    }
    const source = host.replace(/^www\./, "");
    out.push({
      title: item.title,
      description: item.description,
      link,
      image,
      source,
      publishedAt: item.publishedAt,
    });
  }

  return out;
}

