// Enlaces directos a los informes de Google Analytics 4 de la propiedad de DelDeporte.
const BASE = "https://analytics.google.com/analytics/web/";

export const GA_REPORTS = [
  { key: "realtime", label: "Tiempo real", path: "realtime/overview" },
  { key: "home", label: "Resumen", path: "reports/intelligenthome" },
  { key: "demographics", label: "País, ciudad, edad y género", path: "reports/dashboard?r=user-demographics-overview" },
  { key: "acquisition", label: "De dónde llegan", path: "reports/dashboard?r=acquisition-overview" },
  { key: "pages", label: "Páginas más vistas", path: "reports/explorer?r=all-pages-and-screens" },
  { key: "tech", label: "Dispositivos", path: "reports/dashboard?r=user-technology-overview" },
] as const;

/** Con el ID numérico de la propiedad abre el informe; sin él, la portada de Analytics. */
export function gaReportUrl(property: string | null | undefined, path: string) {
  return /^\d{1,20}$/.test(property ?? "") ? `${BASE}#/p${property}/${path}` : BASE;
}
