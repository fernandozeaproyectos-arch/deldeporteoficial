// ─────────────────────────────────────────────────────────────────────────────
// CAPTACIÓN DIRECTA DE FUENTES OFICIALES (sin IA, sin API deportiva).
//
// Cada fuente usa su mecanismo estable: RSS cuando existe y, si no, la página
// índice oficial de noticias. No se recorre el sitio completo: como máximo se
// leen los primeros artículos del índice para obtener imagen y fecha original.
// Los resultados se guardan en caché durante dos horas.
// ─────────────────────────────────────────────────────────────────────────────

import { extractSourceDate, sourceDateFromFeed } from "./source-date";

export interface OfficialItem {
  title: string;
  description: string;
  link: string;
  image?: string;
  source: string;
  publishedAt?: string;
  /** Cómo se obtuvo la fecha original. */
  dateMethod?: string;
}

export interface OfficialSourceConfig {
  id: string;
  name: string;
  host: string;
  /** "rss" | "index" | "unavailable" */
  mechanism: "rss" | "index" | "unavailable";
  url?: string;
  /** Enlaces de artículo válidos dentro de la página índice. */
  articlePattern?: RegExp;
  /** Motivo cuando la fuente no tiene mecanismo estable. */
  unavailableReason?: string;
}

export const OFFICIAL_SOURCES: OfficialSourceConfig[] = [
  {
    id: "america",
    name: "Club América",
    host: "clubamerica.com.mx",
    mechanism: "rss",
    url: "https://www.clubamerica.com.mx/rss",
  },
  {
    id: "chivas",
    name: "Chivas",
    host: "chivasdecorazon.com.mx",
    mechanism: "index",
    url: "https://chivasdecorazon.com.mx/es/noticias",
    articlePattern: /^https?:\/\/(www\.)?chivasdecorazon\.com\.mx\/es\/noticias\/[^"'\s]+$/i,
  },
  {
    id: "ligamx",
    name: "Liga MX",
    host: "ligamx.net",
    mechanism: "index",
    url: "https://ligamx.net/",
    articlePattern: /^https?:\/\/(www\.)?ligamx\.net\/cancha\/[^"'\s]*noticia[^"'\s]*$/i,
  },
  {
    id: "realmadrid",
    name: "Real Madrid",
    host: "realmadrid.com",
    mechanism: "index",
    url: "https://www.realmadrid.com/es-ES/noticias",
    articlePattern: /^https?:\/\/(www\.)?realmadrid\.com\/es-ES\/[^"'\s]*noticias\/[^"'\s]+$/i,
  },
  {
    id: "barcelona",
    name: "FC Barcelona",
    host: "fcbarcelona.com",
    mechanism: "index",
    url: "https://www.fcbarcelona.com/es/noticias",
    articlePattern: /^https?:\/\/(www\.)?fcbarcelona\.com\/es\/[^"'\s]*noticias\/[^"'\s]+$/i,
  },
  {
    id: "uefa",
    name: "UEFA",
    host: "uefa.com",
    mechanism: "unavailable",
    unavailableReason:
      "uefa.com bloquea las peticiones automatizadas (sin RSS público ni índice legible desde el servidor)",
  },
];

const CACHE_MS = 2 * 60 * 60 * 1000;
const cache = new Map<string, { at: number; items: OfficialItem[] }>();

/** Estado de la última captación por fuente (para la bitácora). */
export const officialSourceStatus = new Map<string, string>();

function decode(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function tag(block: string, name: string): string {
  const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"));
  return m?.[1] ? decode(m[1]) : "";
}

export function parseRssItems(xml: string, cfg: OfficialSourceConfig): OfficialItem[] {
  const blocks = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
  const out: OfficialItem[] = [];
  for (const block of blocks) {
    const title = tag(block, "title");
    const link = tag(block, "link") || block.match(/<link[^>]*href=["']([^"']+)["']/i)?.[1] || "";
    if (!title || !/^https?:\/\//i.test(link)) continue;
    const date =
      sourceDateFromFeed(tag(block, "pubDate")) ??
      sourceDateFromFeed(tag(block, "published")) ??
      sourceDateFromFeed(tag(block, "updated")) ??
      sourceDateFromFeed(tag(block, "dc:date"));
    const image =
      block.match(/<enclosure[^>]+url=["']([^"']+\.(?:jpg|jpeg|png|webp))["']/i)?.[1] ??
      block.match(/<media:content[^>]+url=["']([^"']+)["']/i)?.[1] ??
      block.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1];
    out.push({
      title,
      description: tag(block, "description"),
      link,
      image,
      source: cfg.host,
      publishedAt: date?.iso,
      dateMethod: date?.method,
    });
  }
  return out;
}

export function parseIndexLinks(html: string, cfg: OfficialSourceConfig): string[] {
  const pattern = cfg.articlePattern;
  if (!pattern) return [];
  const origin = new URL(cfg.url ?? `https://${cfg.host}`).origin;
  const found = new Set<string>();
  for (const m of html.matchAll(/href=["']([^"']+)["']/gi)) {
    const raw = m[1]!;
    if (raw.startsWith("#") || /^(mailto|javascript):/i.test(raw)) continue;
    let abs: string;
    try {
      abs = new URL(raw, origin).toString();
    } catch {
      continue;
    }
    if (pattern.test(abs)) found.add(abs.split("#")[0]!);
  }
  return [...found];
}

/** Metadatos de un artículo oficial: título, resumen, imagen y fecha original. */
export function parseArticleMeta(html: string, link: string, cfg: OfficialSourceConfig): OfficialItem | null {
  const meta = (key: string) =>
    html.match(
      new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']+)["']`, "i"),
    )?.[1] ??
    html.match(
      new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${key}["']`, "i"),
    )?.[1];

  const title = decode(meta("og:title") ?? tag(html, "title"));
  if (!title) return null;
  const date = extractSourceDate(html);
  return {
    title,
    description: decode(meta("og:description") ?? meta("description") ?? ""),
    link,
    image: meta("og:image") ?? meta("twitter:image"),
    source: cfg.host,
    publishedAt: date?.iso,
    dateMethod: date?.method,
  };
}

export interface OfficialFetchOptions {
  fetchImpl?: typeof fetch;
  /** Artículos leídos como máximo por fuente de tipo índice. */
  maxArticles?: number;
  now?: number;
  /** Ignora la caché (sólo pruebas). */
  noCache?: boolean;
}

async function get(url: string, doFetch: typeof fetch): Promise<string | null> {
  try {
    const res = await doFetch(url, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; DelDeporteBot/1.0)" },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

/** Captación directa de UNA fuente oficial. Sin IA y con caché de dos horas. */
export async function fetchOfficialSource(
  cfg: OfficialSourceConfig,
  opts: OfficialFetchOptions = {},
): Promise<OfficialItem[]> {
  if (cfg.mechanism === "unavailable" || !cfg.url) {
    officialSourceStatus.set(cfg.id, `no disponible: ${cfg.unavailableReason ?? "sin mecanismo estable"}`);
    return [];
  }
  const now = opts.now ?? Date.now();
  const hit = cache.get(cfg.id);
  if (!opts.noCache && hit && now - hit.at < CACHE_MS) return hit.items;

  const doFetch = opts.fetchImpl ?? fetch;
  const max = opts.maxArticles ?? 4;
  let items: OfficialItem[] = [];

  const body = await get(cfg.url, doFetch);
  if (!body) {
    officialSourceStatus.set(cfg.id, "no disponible: la fuente no respondió");
    cache.set(cfg.id, { at: now, items: [] });
    return [];
  }

  if (cfg.mechanism === "rss") {
    items = parseRssItems(body, cfg).slice(0, max);
  } else {
    const links = parseIndexLinks(body, cfg).slice(0, max);
    for (const link of links) {
      const html = await get(link, doFetch);
      if (!html) continue;
      const item = parseArticleMeta(html, link, cfg);
      if (item) items.push(item);
    }
  }

  // Sin fecha original verificable el candidato no es elegible para IA.
  items = items.filter((i) => Boolean(i.publishedAt));
  officialSourceStatus.set(
    cfg.id,
    items.length > 0 ? `${cfg.mechanism}: ${items.length} candidatos` : `${cfg.mechanism}: sin candidatos con fecha`,
  );
  cache.set(cfg.id, { at: now, items });
  return items;
}

/** Captación directa de todas las fuentes oficiales configuradas. */
export async function fetchAllOfficialSources(opts: OfficialFetchOptions = {}): Promise<OfficialItem[]> {
  const out: OfficialItem[] = [];
  for (const cfg of OFFICIAL_SOURCES) {
    out.push(...(await fetchOfficialSource(cfg, opts)));
  }
  return out;
}
