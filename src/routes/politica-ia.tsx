import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const URL = "https://deldeporte.com/politica-ia";

export const Route = createFileRoute("/politica-ia")({
  head: () => ({
    meta: [
      { title: tr("Uso de inteligencia artificial — DelDeporte.com") },
      { name: "description", content: tr("Motor RSS sin inteligencia artificial: fuentes, verificación, tono constructivo y responsabilidad editorial.") },
      { property: "og:title", content: tr("Uso de inteligencia artificial — DelDeporte.com") },
      { property: "og:description", content: tr("Nuestra política de automatización editorial sin inteligencia artificial.") },
      { property: "og:url", content: pageUrl(URL) },
    ],
    links: pageLinks(URL),
  }),
  component: Page,
});

function Page() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <article className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="font-display text-4xl md:text-5xl">{tr("Automatización editorial sin IA")}</h1>
        <p className="mt-4 text-lg text-muted-foreground">{tr("La inteligencia artificial está desactivada para la generación de noticias, titulares, resúmenes e imágenes de DelDeporte.com.")}</p>
        <h2 className="mt-10 font-display text-2xl">{tr("Traducciones")}</h2>
        <p className="mt-3">{tr("Usamos IA únicamente para traducir noticias propias al inglés y al portugués. Estas traducciones se publican de forma automática y la redacción corrige los errores que detecta. Cada una enlaza a su original en español.")}</p>
        <h2 className="mt-8 font-display text-2xl">{tr("Noticias a partir de fuentes identificadas")}</h2>
        <p className="mt-3">{tr("El motor RSS recopila material reciente, identifica información factual y organiza noticias mediante reglas locales. Cada nota conserva la atribución y el enlace a su fuente. Un glosario contextual permite variar expresiones sin modificar resultados, cifras, nombres o declaraciones literales.")}</p>
        <h2 className="mt-8 font-display text-2xl">{tr("Actualidad y verificación")}</h2>
        <p className="mt-3">{tr("Trabajamos con información de las últimas 24 horas. No inventamos declaraciones, estadísticas, acontecimientos ni análisis tácticos. Si el material es insuficiente, la nota no se publica. Los contenidos que no superan los controles quedan retenidos o se descartan.")}</p>
        <h2 className="mt-8 font-display text-2xl">{tr("Tono y responsabilidad editorial")}</h2>
        <p className="mt-3">{tr("Informamos con respeto y enfoque constructivo. Las derrotas, lesiones, sanciones y errores se describen con precisión. El tono positivo no modifica los hechos ni oculta información relevante. Las opiniones se distinguen del análisis factual.")}</p>
        <h2 className="mt-8 font-display text-2xl">{tr("Fotografías y correcciones")}</h2>
        <p className="mt-3">{tr("Conservamos las fotografías originales y su crédito. No ampliamos ni generamos imágenes con IA. La redacción puede revisar y corregir el contenido automatizado conforme a nuestra política de correcciones.")}</p>
      </article>
      <SiteFooter />
    </div>
  );
}