// Títulos, descripción y datos estructurados de las páginas de Analytics de NFL, NBA y MLB.
import { tr } from "@/lib/i18n/core";
import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { SPORT_INFO, type UsSport } from "./us-sports";

const BASE = "https://deldeporte.com";
const TEXT: Record<UsSport, { title: string; description: string }> = {
  nfl: {
    title: "NFL: estadísticas, líderes, Power Ranking y líneas de apuesta | DelDeporte Analytics",
    description: "Estadísticas de la NFL por equipo y jugador: clasificación AFC y NFC, Power DelDeporte, 16 indicadores, comparador con radar, líderes y líneas de cada juego.",
  },
  nba: {
    title: "NBA: estadísticas, líderes, Power Ranking y líneas de apuesta | DelDeporte Analytics",
    description: "Estadísticas de la NBA por equipo y jugador: clasificación Este y Oeste, Power DelDeporte, 14 indicadores, comparador con radar, líderes y líneas de cada juego.",
  },
  mlb: {
    title: "MLB: estadísticas, líderes, Power Ranking y récords | DelDeporte Analytics",
    description: "Estadísticas de la MLB por equipo y jugador: clasificación de la Liga Americana y la Nacional, Power DelDeporte, 16 indicadores de bateo y pitcheo, comparador y líderes.",
  },
};

export function usSportHead(sport: UsSport) {
  const url = `${BASE}/analytics/${sport}`;
  const text = TEXT[sport];
  const title = tr(text.title), description = tr(text.description);
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: pageUrl(url) },
      { property: "og:image", content: `${BASE}/analytics-og.jpg` },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "675" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: `${BASE}/analytics-og.jpg` },
    ],
    links: pageLinks(url),
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: tr("Inicio"), item: pageUrl(`${BASE}/`) },
            { "@type": "ListItem", position: 2, name: tr("Analytics"), item: pageUrl(`${BASE}/analytics`) },
            { "@type": "ListItem", position: 3, name: SPORT_INFO[sport].name, item: pageUrl(url) },
          ],
        }),
      },
    ],
  };
}
