// ─────────────────────────────────────────────────────────────────────────────
// CAPTACIÓN DIRECTA DE FUENTES (sin IA, sin API deportiva).
//
// Cada fuente del registro usa su mecanismo comprobado: RSS cuando existe y, si
// no, la página índice oficial de noticias. No se recorre el sitio completo:
// como máximo se leen los primeros artículos del índice para obtener imagen y
// fecha original. Se respeta un refresco de 60 min (prioritarias) o 120 min
// (resto), con ETag y Last-Modified cuando el servidor los ofrece.
// ─────────────────────────────────────────────────────────────────────────────

import { extractSourceDate, sourceDateFromFeed } from "./source-date";
import { ACTIVE_FEEDS, FEED_SOURCES, isNonArticleUrl, refreshMs, type FeedSource } from "./feed-registry";
import { recordSourceCheck } from "./source-health";

export interface OfficialItem {
  title: string;
  description: string;
  link: string;
  image?: string;
  source: string;
  publishedAt?: string;
  /** Cómo se obtuvo la fecha original. */
  dateMethod?: string;
  /** Categoría editorial declarada por la fuente. */
  category?: string;
  /** Resumen íntegro del feed: respaldo de extracción. */
  feedDescription?: string;
  /** Identificador de la fuente en el registro. */
  feedId?: string;
}

export interface OfficialSourceConfig {
  id: string;
  name: string;
  host: string;
  /** "rss" | "index" | "unavailable" */
  mechanism: "rss" | "index" | "unavailable";
  url?: string;
  articlePattern?: RegExp;
  excludePattern?: RegExp;
  category?: string;
  priority?: boolean;
  unavailableReason?: string;
}

function toConfig(feed: FeedSource): OfficialSourceConfig {
  return {
    id: feed.id,
    name: feed.name,
    host: feed.host,
    mechanism: feed.kind === "disabled" ? "unavailable" : feed.kind,
    url: feed.url,
    articlePattern: feed.articlePattern,
    excludePattern: feed.excludePattern,
    category: feed.category,
    priority: feed.priority,
    unavailableReason: feed.disabledReason,
  };
}

export const OFFICIAL_SOURCES: OfficialSourceConfig[] = FEED_SOURCES.map(toConfig);

const cache = new Map<string, { at: number; items: OfficialItem[]; etag?: string; lastModified?: string }>();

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
  const blocks = xml.match(/<(item|entry)[\s\S]*?<\/\1>/gi) ?? [];
  const out: OfficialItem[] = [];
  for (const block of blocks) {
    const title = tag(block, "title");
    const atomLinks = [...block.matchAll(/<link\b([^>]*)>/gi)];
    const alternate = atomLinks.find((m) => !/rel=["'](?:self|enclosure)["']/i.test(m[1]!));
    const link = tag(block, "link") || decode(alternate?.[1]?.match(/href=["']([^"']+)["']/i)?.[1] ?? "");
    if (!title || !/^https?:\/\//i.test(link)) continue;
    if (isNonArticleUrl(link)) continue;
    if (cfg.excludePattern?.test(link)) continue;
    const date =
      sourceDateFromFeed(tag(block, "pubDate")) ??
      sourceDateFromFeed(tag(block, "published")) ??
      sourceDateFromFeed(tag(block, "updated")) ??
      sourceDateFromFeed(tag(block, "dc:date"));
    const image =
      block.match(/<enclosure[^>]+url=["']([^"']+\.(?:jpg|jpeg|png|webp))["']/i)?.[1] ??
      block.match(/<media:content[^>]+url=["']([^"']+)["']/i)?.[1] ??
      block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i)?.[1] ??
      block.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1];
    const description = tag(block, "description") || tag(block, "summary");
    const full = tag(block, "content:encoded") || tag(block, "content");
    out.push({
      title,
      description,
      link,
      image,
      source: cfg.host,
      publishedAt: date?.iso,
      dateMethod: date?.method,
      category: cfg.category,
      feedDescription: full.length > description.length ? full : description,
      feedId: cfg.id,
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
    const clean = abs.split("#")[0]!;
    if (!pattern.test(clean)) continue;
    if (cfg.excludePattern?.test(clean)) continue;
    if (isNonArticleUrl(clean)) continue;
    found.add(clean);
  }
  return [...found];
}

/** Metadatos de un artículo: título, resumen, imagen y fecha original. */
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
  const description = decode(meta("og:description") ?? meta("description") ?? "");
  return {
    title,
    description,
    link,
    image: meta("og:image") ?? meta("twitter:image"),
    source: cfg.host,
    publishedAt: date?.iso,
    dateMethod: date?.method,
    category: cfg.category,
    feedDescription: description,
    feedId: cfg.id,
  };
}

export interface OfficialFetchOptions {
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  /** Artículos leídos como máximo por fuente de tipo índice. */
  maxArticles?: number;
  now?: number;
  /** Ignora la caché (sólo pruebas). */
  noCache?: boolean;
  /** URLs canónicas ya analizadas en 24 h: no se vuelven a descargar. */
  skipUrls?: Set<string>;
}

async function get(
  url: string,
  doFetch: typeof fetch,
  conditional?: { etag?: string; lastModified?: string },
  signal?: AbortSignal,
): Promise<{ body: string | null; notModified: boolean; etag?: string; lastModified?: string; error?: string }> {
  try {
    const headers: Record<string, string> = {
      "user-agent": "Mozilla/5.0 (compatible; DelDeporteBot/1.0)",
    };
    if (conditional?.etag) headers["if-none-match"] = conditional.etag;
    if (conditional?.lastModified) headers["if-modified-since"] = conditional.lastModified;
    const res = await doFetch(url, { headers, signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(12_000)]) : AbortSignal.timeout(12_000) });
    if (res.status === 304) return { body: null, notModified: true };
    if (!res.ok) return { body: null, notModified: false, error: `HTTP ${res.status}` };
    return {
      body: await res.text(),
      notModified: false,
      etag: res.headers?.get?.("etag") ?? undefined,
      lastModified: res.headers?.get?.("last-modified") ?? undefined,
    };
  } catch (err) {
    return { body: null, notModified: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/** Captación directa de UNA fuente. Sin IA y con caché por prioridad. */
export async function fetchOfficialSource(
  cfg: OfficialSourceConfig,
  opts: OfficialFetchOptions = {},
): Promise<OfficialItem[]> {
  const feed = FEED_SOURCES.find((f) => f.id === cfg.id);
  const ttl = feed ? refreshMs(feed) : 120 * 60_000;
  const now = opts.now ?? Date.now();

  if (cfg.mechanism === "unavailable" || !cfg.url) {
    const reason = cfg.unavailableReason ?? "sin mecanismo estable";
    officialSourceStatus.set(cfg.id, `no disponible: ${reason}`);
    recordSourceCheck({
      id: cfg.id,
      name: cfg.name,
      mechanism: "no disponible",
      result: "desactivada",
      error: reason,
      priority: cfg.priority,
      now,
    });
    return [];
  }

  const hit = cache.get(cfg.id);
  if (!opts.noCache && hit && now - hit.at < ttl) {
    recordSourceCheck({
      id: cfg.id,
      name: cfg.name,
      mechanism: cfg.mechanism === "rss" ? "rss" : "índice",
      result: "caché",
      found: hit.items.length,
      nextCheckAt: new Date(hit.at + ttl).toISOString(),
      priority: cfg.priority,
      now,
    });
    return hit.items;
  }

  const doFetch = opts.fetchImpl ?? fetch;
  const max = opts.maxArticles ?? 4;
  let items: OfficialItem[] = [];

  const res = await get(cfg.url, doFetch, { etag: hit?.etag, lastModified: hit?.lastModified }, opts.signal);
  if (res.notModified && hit) {
    cache.set(cfg.id, { ...hit, at: now });
    officialSourceStatus.set(cfg.id, "sin cambios");
    recordSourceCheck({
      id: cfg.id,
      name: cfg.name,
      mechanism: cfg.mechanism === "rss" ? "rss" : "índice",
      result: "sin cambios",
      found: hit.items.length,
      nextCheckAt: new Date(now + ttl).toISOString(),
      priority: cfg.priority,
      now,
    });
    return hit.items;
  }
  if (!res.body) {
    officialSourceStatus.set(cfg.id, `no disponible: ${res.error ?? "la fuente no respondió"}`);
    recordSourceCheck({
      id: cfg.id,
      name: cfg.name,
      mechanism: cfg.mechanism === "rss" ? "rss" : "índice",
      result: "error",
      error: res.error ?? "la fuente no respondió",
      nextCheckAt: new Date(now + ttl).toISOString(),
      priority: cfg.priority,
      now,
    });
    cache.set(cfg.id, { at: now, items: [] });
    return [];
  }

  if (cfg.mechanism === "rss") {
    items = parseRssItems(res.body, cfg).slice(0, max * 3);
  } else {
    const links = parseIndexLinks(res.body, cfg)
      .filter((l) => !opts.skipUrls?.has(l))
      .slice(0, max);
    const pages = await Promise.all(links.map(async (link) => {
      if (opts.signal?.aborted) return null;
      const page = await get(link, doFetch, undefined, opts.signal);
      return page.body ? parseArticleMeta(page.body, link, cfg) : null;
    }));
    items.push(...pages.filter((item): item is OfficialItem => item !== null));
  }

  // Sin fecha original verificable el candidato no es elegible para IA.
  const withDate = items.filter((i) => Boolean(i.publishedAt));
  const latest = withDate
    .map((i) => i.publishedAt!)
    .sort()
    .at(-1);
  officialSourceStatus.set(
    cfg.id,
    withDate.length > 0 ? `${cfg.mechanism}: ${withDate.length} candidatos` : `${cfg.mechanism}: sin candidatos con fecha`,
  );
  recordSourceCheck({
    id: cfg.id,
    name: cfg.name,
    mechanism: cfg.mechanism === "rss" ? "rss" : "índice",
    result: withDate.length > 0 ? "ok" : "vacío",
    found: withDate.length,
    latestAt: latest,
    nextCheckAt: new Date(now + ttl).toISOString(),
    priority: cfg.priority,
    now,
  });
  cache.set(cfg.id, { at: now, items: withDate, etag: res.etag, lastModified: res.lastModified });
  return withDate;
}

/**
 * Captación directa de todas las fuentes activas del registro.
 * Una fuente caída nunca detiene a las demás: se registra y se continúa.
 */
export async function fetchAllOfficialSources(opts: OfficialFetchOptions = {}): Promise<OfficialItem[]> {
  const configs = ACTIVE_FEEDS.map(toConfig);
  const results = await Promise.all(
    configs.map(async (cfg) => {
      try {
        return await fetchOfficialSource(cfg, opts);
      } catch (err) {
        officialSourceStatus.set(cfg.id, `error: ${err instanceof Error ? err.message : String(err)}`);
        recordSourceCheck({
          id: cfg.id,
          name: cfg.name,
          mechanism: cfg.mechanism,
          result: "error",
          error: err instanceof Error ? err.message : String(err),
          priority: cfg.priority,
          now: opts.now,
        });
        return [] as OfficialItem[];
      }
    }),
  );
  // Las desactivadas también se registran para que el panel explique el motivo.
  for (const cfg of OFFICIAL_SOURCES.filter((c) => c.mechanism === "unavailable")) {
    recordSourceCheck({
      id: cfg.id,
      name: cfg.name,
      mechanism: "no disponible",
      result: "desactivada",
      error: cfg.unavailableReason,
      priority: cfg.priority,
      now: opts.now,
    });
  }
  // Más recientes primero: la frescura manda en la selección posterior.
  return results
    .flat()
    .sort((a, b) => Date.parse(b.publishedAt ?? "0") - Date.parse(a.publishedAt ?? "0"));
}
