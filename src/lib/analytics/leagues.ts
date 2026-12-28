import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import { ANALYTICS_LEAGUES, FINISHED, PROVIDER_LEAGUES } from "./football";
import { ARCHIVE_COVERAGE } from "./archive-catalog";
import { day } from "./format";
import type { FootballRegion } from "@/lib/football-region";

/** Public address of each competition: /analytics/<slug>. Published URLs, do not rename. */
export const LEAGUE_SLUGS: Record<number, string> = {
  2: "champions-league",
  3: "europa-league",
  848: "conference-league",
  262: "liga-mx",
  140: "laliga",
  39: "premier-league",
  135: "serie-a",
  78: "bundesliga",
  61: "ligue-1",
  253: "mls",
  128: "liga-argentina",
  239: "liga-colombia",
  71: "brasileirao",
  13: "copa-libertadores",
  11: "copa-sudamericana",
  307: "saudi-pro-league",
};
/** Competition with statistics behind each football label of the portal. */
export const REGION_LEAGUE: Partial<Record<FootballRegion, number>> = {
  champions: 2,
  mexico: 262,
  espana: 140,
  inglaterra: 39,
  italia: 135,
  alemania: 78,
  francia: 61,
  "estados-unidos": 253,
  argentina: 128,
  brasil: 71,
  "arabia-saudita": 307,
  libertadores: 13,
  sudamericana: 11,
};
export const leagueBySlug = (slug: string | undefined) =>
  ANALYTICS_LEAGUES.find((l) => LEAGUE_SLUGS[l.id] === slug);

const LATEST_CUT = Math.max(...Object.values(ARCHIVE_COVERAGE).map((c) => Date.parse(c.last)));
/** An archive more than four months behind the newest one is flagged, not hidden. */
export const isStale = (league: number) =>
  !!ARCHIVE_COVERAGE[league] &&
  LATEST_CUT - Date.parse(ARCHIVE_COVERAGE[league].last) > 120 * 86_400_000;

const BASE = "https://deldeporte.com";
const HUB = {
  title: "DelDeporte Analytics | Comparador y análisis de fútbol",
  description:
    "Compara equipos, analiza rendimiento, goles, rachas y tendencias de dieciséis competiciones de fútbol, con fecha de corte y fuente.",
  og: "DelDeporte Analytics",
  ogDescription: "Inteligencia avanzada detrás de cada jugada.",
  url: `${BASE}/analytics`,
};

/** Title, description, canonical and breadcrumb of the hub or of one competition. */
export function analyticsHead(league?: number) {
  const found = ANALYTICS_LEAGUES.find((l) => l.id === league);
  const cut = found && day(ARCHIVE_COVERAGE[found.id].last + "T12:00:00Z");
  const text = !found
    ? HUB
    : PROVIDER_LEAGUES.has(found.id)
      ? {
          title: tr("{0}: estadísticas, goles y rachas | DelDeporte Analytics", [found.name]),
          description: tr("Estadísticas de {0} por equipo en la temporada más reciente: puntos, goles, rachas y comparador con 17 mercados.", [found.name]),
          url: `${BASE}/analytics/${LEAGUE_SLUGS[found.id]}`,
        }
      : FINISHED[found.id]
      ? {
          title: tr("{0}: estadísticas, goles y rachas | DelDeporte Analytics", [found.name]),
          description: tr("Estadísticas de {0} por equipo: puntos, goles, rachas y enfrentamientos directos. Temporada {1} completa, hasta el {2}.", [found.name, FINISHED[found.id].season, cut]),
          url: `${BASE}/analytics/${LEAGUE_SLUGS[found.id]}`,
        }
      : isStale(found.id)
      ? {
          title: tr("{0}: estadísticas, goles y rachas | DelDeporte Analytics", [found.name]),
          description: tr("Estadísticas de {0} por equipo: puntos, goles, rachas y enfrentamientos directos. Archivo histórico con marcadores hasta el {1}.", [found.name, cut]),
          url: `${BASE}/analytics/${LEAGUE_SLUGS[found.id]}`,
        }
      : {
          title: tr("{0}: estadísticas y probabilidades de título | DelDeporte Analytics", [found.name]),
          description: tr("Estadísticas de {0} por equipo: forma, goles, rachas, comparador y probabilidad estimada de título. Marcadores hasta el {1}.", [found.name, cut]),
          url: `${BASE}/analytics/${LEAGUE_SLUGS[found.id]}`,
        };
  const og = tr("og" in text ? text.og : text.title);
  const ogDescription = tr("ogDescription" in text ? text.ogDescription : text.description);
  return {
    meta: [
      { title: tr(text.title) },
      { name: "description", content: tr(text.description) },
      { property: "og:title", content: og },
      { property: "og:description", content: ogDescription },
      { property: "og:url", content: pageUrl(text.url) },
      { name: "twitter:title", content: og },
      { name: "twitter:description", content: ogDescription },
    ],
    links: pageLinks(text.url),
    scripts: found
      ? [
          {
            type: "application/ld+json",
            children: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: tr("Inicio"), item: pageUrl(`${BASE}/`) },
                { "@type": "ListItem", position: 2, name: tr("Analytics"), item: pageUrl(HUB.url) },
                { "@type": "ListItem", position: 3, name: found.name, item: pageUrl(text.url) },
              ],
            }),
          },
        ]
      : [],
  };
}
