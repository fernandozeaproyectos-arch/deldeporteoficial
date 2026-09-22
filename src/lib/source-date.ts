// ─────────────────────────────────────────────────────────────────────────────
// FECHA ORIGINAL DE PUBLICACIÓN DE LA FUENTE.
// Orden obligatorio: RSS/feed → datePublished de JSON-LD → article:published_time
// → metadatos equivalentes verificables. Nunca se usa la hora de captación.
// ─────────────────────────────────────────────────────────────────────────────

export interface SourceDate {
  iso: string;
  /** Origen del dato: feed | json-ld | meta | time */
  method: "feed" | "json-ld" | "meta" | "time";
  /** Desplazamiento declarado por la fuente, si venía en la fecha. */
  timezone: string;
}

const OFFSET_RX = /(Z|[+-]\d{2}:?\d{2})\s*$/i;

function toSourceDate(raw: string, method: SourceDate["method"]): SourceDate | null {
  const value = String(raw ?? "").trim();
  if (!value) return null;
  const ts = Date.parse(value);
  if (!Number.isFinite(ts)) return null;
  // Se rechazan fechas absurdas (futuro lejano o anteriores al año 2000).
  if (ts > Date.now() + 36 * 3_600_000 || ts < Date.parse("2000-01-01")) return null;
  const tz = value.match(OFFSET_RX)?.[1] ?? "UTC";
  return { iso: new Date(ts).toISOString(), method, timezone: tz === "Z" ? "UTC" : tz };
}

function fromJsonLd(html: string): SourceDate | null {
  const blocks = html.match(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi) ?? [];
  for (const block of blocks) {
    const body = block.replace(/^[\s\S]*?>/, "").replace(/<\/script>$/i, "");
    let parsed: unknown;
    try {
      parsed = JSON.parse(body);
    } catch {
      const m = body.match(/"datePublished"\s*:\s*"([^"]+)"/);
      const fallback = m?.[1] ? toSourceDate(m[1], "json-ld") : null;
      if (fallback) return fallback;
      continue;
    }
    const stack: any[] = [parsed];
    while (stack.length) {
      const node = stack.pop();
      if (!node || typeof node !== "object") continue;
      if (Array.isArray(node)) {
        stack.push(...node);
        continue;
      }
      const value = (node as any).datePublished ?? (node as any).dateCreated;
      const found = typeof value === "string" ? toSourceDate(value, "json-ld") : null;
      if (found) return found;
      stack.push(...Object.values(node as Record<string, unknown>));
    }
  }
  return null;
}

const META_KEYS = [
  "article:published_time",
  "og:article:published_time",
  "datePublished",
  "date",
  "pubdate",
  "publish-date",
  "article:published",
  "sailthru.date",
  "parsely-pub-date",
  "DC.date.issued",
];

function fromMeta(html: string): SourceDate | null {
  for (const key of META_KEYS) {
    const rx = new RegExp(
      `<meta[^>]+(?:property|name|itemprop)=["']${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["'][^>]*>`,
      "i",
    );
    const tag = html.match(rx)?.[0];
    if (!tag) continue;
    const content = tag.match(/content=["']([^"']+)["']/i)?.[1];
    const found = content ? toSourceDate(content, "meta") : null;
    if (found) return found;
  }
  return null;
}

function fromTimeTag(html: string): SourceDate | null {
  const tag = html.match(/<time[^>]+datetime=["']([^"']+)["']/i)?.[1];
  return tag ? toSourceDate(tag, "time") : null;
}

/** Fecha declarada por un feed (RSS/Atom/JSON). Máxima prioridad. */
export function sourceDateFromFeed(raw?: string | null): SourceDate | null {
  return raw ? toSourceDate(raw, "feed") : null;
}

/** Fecha original extraída del HTML de la página del medio. */
export function extractSourceDate(html: string): SourceDate | null {
  const doc = String(html ?? "");
  if (!doc) return null;
  return fromJsonLd(doc) ?? fromMeta(doc) ?? fromTimeTag(doc);
}

/** Motivo normalizado cuando no existe fecha original verificable. */
export const MISSING_SOURCE_DATE = "missing_source_date";
