// ─────────────────────────────────────────────────────────────────────────────
// REGISTRO DE FUENTES DIRECTAS (RSS / índice oficial).
//
// Cada entrada se comprobó con una petición real antes de activarla: debe
// responder 200, entregar artículos con URL canónica, título completo y fecha.
// Las fuentes sin mecanismo estable quedan listadas como `disabled` con el
// motivo exacto, para que el panel lo muestre en lugar de fingir cobertura.
//
// Este módulo no llama a ninguna IA ni a la API deportiva.
// ─────────────────────────────────────────────────────────────────────────────

export type FeedKind = "rss" | "index" | "disabled";

export interface FeedSource {
  id: string;
  name: string;
  host: string;
  kind: FeedKind;
  url?: string;
  /** Categoría editorial por defecto del material de esta fuente. */
  category: string;
  /** Explicitly English sources are excluded from Spanish-only intake. */
  language?: "es" | "en";
  /** Fuentes prioritarias: se refrescan cada 60 min; el resto cada 120 min. */
  priority?: boolean;
  /** Enlaces de artículo válidos dentro de una página índice. */
  articlePattern?: RegExp;
  /** Enlaces del índice que nunca son artículos utilizables. */
  excludePattern?: RegExp;
  /** Motivo cuando la fuente queda desactivada. */
  disabledReason?: string;
}

export const FEED_SOURCES: FeedSource[] = [
  { id: "as-masdeporte", name: "AS Más Deporte", host: "as.com", kind: "rss", url: "https://feeds.as.com/mrss-s/pages/as/site/as.com/section/masdeporte/portada", category: "otros-deportes" },
  { id: "marca-boxeo", name: "Marca Boxeo", host: "marca.com", kind: "rss", url: "https://e00-marca.uecdn.es/rss/boxeo.xml", category: "otros-deportes" },
  { id: "marca-otros", name: "Marca Otros Deportes", host: "marca.com", kind: "rss", url: "https://e00-marca.uecdn.es/rss/otros-deportes.xml", category: "otros-deportes" },
  // ── México y Liga MX ──────────────────────────────────────────────────────
  {
    id: "america",
    name: "Club América",
    host: "clubamerica.com.mx",
    kind: "rss",
    url: "https://www.clubamerica.com.mx/rss",
    category: "futbol",
    priority: true,
  },
  {
    id: "record",
    name: "Récord",
    host: "record.com.mx",
    kind: "rss",
    url: "https://www.record.com.mx/rss",
    category: "futbol",
    priority: true,
  },
  {
    id: "mediotiempo",
    name: "Mediotiempo",
    host: "mediotiempo.com",
    kind: "index",
    url: "https://www.mediotiempo.com/futbol/liga-mx",
    category: "futbol",
    priority: true,
    articlePattern: /^https?:\/\/(www\.)?mediotiempo\.com\/(futbol|automovilismo|basquetbol|nfl|tenis)\/[a-z0-9-]+\/[a-z0-9-]{20,}$/i,
    excludePattern: /(tabla|calendario|resultados|en-vivo|donde-ver-horarios|expansion)/i,
  },
  {
    id: "tudn",
    name: "TUDN",
    host: "tudn.com",
    kind: "index",
    url: "https://www.tudn.com/futbol/liga-mx",
    category: "futbol",
    priority: true,
    articlePattern: /^https?:\/\/(www\.)?tudn\.com\/futbol\/liga-mx\/[a-z0-9-]{25,}$/i,
    excludePattern: /(tabla|calendario|resultados-en-vivo|video|fotos)/i,
  },
  {
    id: "chivas",
    name: "Chivas",
    host: "chivasdecorazon.com.mx",
    kind: "index",
    url: "https://chivasdecorazon.com.mx/es/noticias",
    category: "futbol",
    priority: true,
    articlePattern: /^https?:\/\/(www\.)?chivasdecorazon\.com\.mx\/es\/noticias\/[^"'\s]+$/i,
  },
  {
    id: "ligamx",
    name: "Liga MX",
    host: "ligamx.net",
    kind: "index",
    url: "https://ligamx.net/",
    category: "futbol",
    priority: true,
    articlePattern: /^https?:\/\/(www\.)?ligamx\.net\/cancha\/[^"'\s]*noticia[^"'\s]*$/i,
  },
  {
    id: "clarosports",
    name: "Claro Sports",
    host: "claro-sports.com",
    kind: "disabled",
    category: "futbol",
    disabledReason: "el dominio no responde desde el servidor (sin RSS ni índice accesible)",
  },
  {
    id: "tvazteca",
    name: "TV Azteca Deportes",
    host: "tvazteca.com",
    kind: "disabled",
    category: "futbol",
    disabledReason: "responde 406 a las peticiones automatizadas",
  },
  {
    id: "foxsportsmx",
    name: "Fox Sports México",
    host: "foxsports.com.mx",
    kind: "disabled",
    category: "futbol",
    disabledReason: "la sección de noticias devuelve 404 desde el servidor",
  },
  {
    id: "espnmx",
    name: "ESPN México",
    host: "espn.com.mx",
    kind: "disabled",
    category: "futbol",
    disabledReason: "el RSS en español devuelve 202 sin contenido; se usa el RSS internacional de ESPN",
  },

  // ── España y Europa ───────────────────────────────────────────────────────
  {
    id: "marca-futbol",
    name: "Marca",
    host: "marca.com",
    kind: "rss",
    url: "https://e00-marca.uecdn.es/rss/futbol/mas-futbol.xml",
    category: "futbol",
    priority: true,
  },
  {
    id: "marca-portada",
    name: "Marca (portada)",
    host: "marca.com",
    kind: "rss",
    url: "https://e00-marca.uecdn.es/rss/portada.xml",
    category: "futbol",
  },
  {
    id: "as-futbol",
    name: "AS",
    host: "as.com",
    kind: "rss",
    url: "https://as.com/rss/futbol/portada.xml",
    category: "futbol",
    priority: true,
  },
  {
    id: "mundodeportivo",
    name: "Mundo Deportivo",
    host: "mundodeportivo.com",
    kind: "rss",
    url: "https://www.mundodeportivo.com/feed/rss/home",
    category: "futbol",
    priority: true,
  },
  {
    id: "bbc-football",
    language: "en",
    name: "BBC Sport",
    host: "bbc.co.uk",
    kind: "rss",
    url: "https://feeds.bbci.co.uk/sport/football/rss.xml",
    category: "futbol",
  },
  {
    id: "skysports",
    language: "en",
    name: "Sky Sports",
    host: "skysports.com",
    kind: "rss",
    url: "https://www.skysports.com/rss/12040",
    category: "futbol",
  },
  {
    id: "realmadrid",
    name: "Real Madrid",
    host: "realmadrid.com",
    kind: "index",
    url: "https://www.realmadrid.com/es-ES/noticias",
    category: "futbol",
    priority: true,
    articlePattern: /^https?:\/\/(www\.)?realmadrid\.com\/es-ES\/[^"'\s]*noticias\/[^"'\s]+$/i,
  },
  {
    id: "barcelona",
    name: "FC Barcelona",
    host: "fcbarcelona.com",
    kind: "index",
    url: "https://www.fcbarcelona.com/es/noticias",
    category: "futbol",
    priority: true,
    articlePattern: /^https?:\/\/(www\.)?fcbarcelona\.com\/es\/[^"'\s]*noticias\/[^"'\s]+$/i,
  },
  {
    id: "uefa",
    name: "UEFA",
    host: "uefa.com",
    kind: "disabled",
    category: "futbol",
    disabledReason: "el RSS responde 200 pero sin artículos y el sitio bloquea la lectura automatizada",
  },
  {
    id: "laliga",
    name: "LaLiga",
    host: "laliga.com",
    kind: "disabled",
    category: "futbol",
    disabledReason: "sin RSS público; su índice exige JavaScript",
  },
  {
    id: "premierleague",
    name: "Premier League",
    host: "premierleague.com",
    kind: "disabled",
    category: "futbol",
    disabledReason: "sin RSS público (404); se cubre con medios en español del registro",
  },
  {
    id: "sport-es",
    name: "Sport",
    host: "sport.es",
    kind: "disabled",
    category: "futbol",
    disabledReason: "responde 406 a las peticiones automatizadas",
  },

  // ── Argentina y Colombia ──────────────────────────────────────────────────
  {
    id: "ole",
    name: "Olé",
    host: "ole.com.ar",
    kind: "rss",
    url: "https://www.ole.com.ar/rss/ultimas-noticias/",
    category: "futbol",
  },
  {
    id: "tycsports",
    name: "TyC Sports",
    host: "tycsports.com",
    kind: "disabled",
    category: "futbol",
    disabledReason: "sin RSS público (404); su índice no distingue artículos de secciones",
  },
  {
    id: "futbolred",
    name: "FutbolRed",
    host: "futbolred.com",
    kind: "disabled",
    category: "futbol",
    disabledReason: "responde 403 a las peticiones automatizadas",
  },
  {
    id: "caracol",
    name: "Caracol Deportes",
    host: "caracol.com.co",
    kind: "disabled",
    category: "futbol",
    disabledReason: "el RSS de deportes devuelve 404",
  },
  {
    id: "winsports",
    name: "Win Sports",
    host: "wintv.com.co",
    kind: "disabled",
    category: "futbol",
    disabledReason: "el dominio no responde desde el servidor",
  },

  // ── Otros deportes ────────────────────────────────────────────────────────
  {
    id: "motorsport-f1",
    name: "Motorsport F1",
    host: "motorsport.com",
    kind: "rss",
    url: "https://es.motorsport.com/rss/f1/news/",
    language: "es",
    category: "formula-1",
  },
  {
    id: "formula1",
    language: "en",
    name: "Formula1.com",
    host: "formula1.com",
    kind: "rss",
    url: "https://www.formula1.com/en/latest/all.xml",
    category: "formula-1",
  },
  {
    id: "marca-f1",
    name: "Marca F1",
    host: "marca.com",
    kind: "rss",
    url: "https://e00-marca.uecdn.es/rss/motor/formula1.xml",
    category: "formula-1",
  },
  {
    id: "motorsport-motogp",
    name: "Motorsport MotoGP",
    host: "motorsport.com",
    kind: "rss",
    url: "https://es.motorsport.com/rss/motogp/news/",
    language: "es",
    category: "motogp",
  },
  {
    id: "motogp",
    name: "MotoGP.com",
    host: "motogp.com",
    kind: "index",
    url: "https://www.motogp.com/es/news",
    category: "motogp",
    articlePattern: /^https?:\/\/(www\.)?motogp\.com\/es\/news\/20\d{2}\/\d{2}\/\d{2}\/[a-z0-9-]+\/\d+$/i,
  },
  {
    id: "espn-nba",
    language: "en",
    name: "ESPN NBA",
    host: "espn.com",
    kind: "rss",
    url: "https://www.espn.com/espn/rss/nba/news",
    category: "nba",
    disabledReason: "las páginas de artículo responden 202 sin cuerpo legible (contenido cargado por script)",
  },
  {
    id: "marca-nba",
    name: "Marca NBA",
    host: "marca.com",
    kind: "rss",
    url: "https://e00-marca.uecdn.es/rss/baloncesto/nba.xml",
    category: "nba",
  },
  {
    id: "espn-nfl",
    language: "en",
    name: "ESPN NFL",
    host: "espn.com",
    kind: "rss",
    url: "https://www.espn.com/espn/rss/nfl/news",
    category: "nfl",
    disabledReason: "las páginas de artículo responden 202 sin cuerpo legible (contenido cargado por script)",
  },
  {
    id: "espn-tenis",
    language: "en",
    name: "ESPN Tenis",
    host: "espn.com",
    kind: "rss",
    url: "https://www.espn.com/espn/rss/tennis/news",
    category: "tenis",
    disabledReason: "las páginas de artículo responden 202 sin cuerpo legible (contenido cargado por script)",
  },
  {
    id: "as-tenis",
    name: "AS Tenis",
    host: "as.com",
    kind: "rss",
    url: "https://as.com/rss/tenis/portada.xml",
    category: "tenis",
  },
  {
    id: "marca-tenis",
    name: "Marca Tenis",
    host: "marca.com",
    kind: "rss",
    url: "https://e00-marca.uecdn.es/rss/tenis.xml",
    category: "tenis",
  },
  {
    id: "espn-f1",
    language: "en",
    name: "ESPN F1",
    host: "espn.com",
    kind: "rss",
    url: "https://www.espn.com/espn/rss/f1/news",
    category: "formula-1",
    disabledReason: "las páginas de artículo responden 202 sin cuerpo legible (contenido cargado por script)",
  },
  {
    id: "nba-com",
    name: "NBA.com",
    host: "nba.com",
    kind: "disabled",
    category: "nba",
    disabledReason: "su RSS responde 200 pero sin artículos; se cubre con ESPN NBA y Marca NBA",
  },
  {
    id: "nfl-com",
    name: "NFL.com",
    host: "nfl.com",
    kind: "disabled",
    category: "nfl",
    disabledReason: "sin RSS público (404); se cubre con ESPN NFL",
  },
  {
    id: "atp",
    name: "ATP Tour",
    host: "atptour.com",
    kind: "disabled",
    category: "tenis",
    disabledReason: "responde 403 a las peticiones automatizadas",
  },
  {
    id: "wta",
    name: "WTA",
    host: "wtatennis.com",
    kind: "disabled",
    category: "tenis",
    disabledReason: "sin RSS público (404)",
  },
  {
    id: "elpais-deportes",
    name: "El País Deportes",
    host: "elpais.com",
    kind: "rss",
    url: "https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/section/deportes/portada",
    category: "futbol",
    language: "es",
  },
  {
    id: "marca-motor",
    name: "Marca Motor",
    host: "marca.com",
    kind: "rss",
    url: "https://www.marca.com/rss/motor.xml",
    category: "formula-1",
    language: "es",
  },
];

export const ACTIVE_FEEDS = FEED_SOURCES.filter((f) => f.kind !== "disabled" && f.language !== "en");
export const DISABLED_FEEDS = FEED_SOURCES.filter((f) => f.kind === "disabled" || f.language === "en")
  .map(f => f.language === "en" ? { ...f, disabledReason: "fuente en inglés; publicación exclusivamente en español" } : f);

/** Refresco máximo: 60 min para fuentes prioritarias, 120 min para el resto. */
export function refreshMs(feed: FeedSource): number {
  return (feed.priority ? 60 : 120) * 60_000;
}

/** Páginas que nunca son una noticia: etiquetas, tablas, galerías, vídeos. */
export const NON_ARTICLE_URL =
  /\/(tag|tags|etiqueta|etiquetas|categoria|category|tabla|tablas|standings|clasificacion|calendario|fixtures|resultados-en-vivo|en-vivo|live|estadisticas|stats|galeria|galerias|fotos|photos|video|videos|multimedia|podcast|autor|author|buscar|search)(\/|$|\?)/i;

export function isNonArticleUrl(url: string): boolean {
  try {
    return NON_ARTICLE_URL.test(new URL(url).pathname);
  } catch {
    return true;
  }
}
