import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const URL = "https://deldeporte.com/estandares-editoriales";
const description = "Consulta los principios editoriales de DelDeporte.com, la verificación de información, las correcciones y la automatización editorial sin IA.";

export const Route = createFileRoute("/estandares-editoriales")({
  head: () => ({
    meta: [
      { title: tr("Estándares editoriales — DelDeporte.com") },
      { name: "description", content: description },
      { property: "og:title", content: tr("Estándares editoriales — DelDeporte.com") },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: pageUrl(URL) },
      { name: "twitter:card", content: "summary" },
    ],
    links: pageLinks(URL),
  }),
  component: Page,
});

function Page() {
  const link = "inline-block py-2 font-display text-2xl text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary";
  const text = "mt-1 text-sm leading-relaxed text-muted-foreground";

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-10 md:py-12">
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{tr("DelDeporte Media")}</p>
        <h1 className="mt-3 font-display text-4xl md:text-5xl">{tr("Estándares editoriales")}</h1>
        <p className="mt-4 text-lg text-muted-foreground">{tr("Conoce los criterios que orientan nuestra cobertura y consulta cada política en su documento original.")}</p>
        <nav aria-label={tr("Políticas editoriales")} className="mt-8">
          <ul className="grid gap-6 sm:grid-cols-2">
            <li className="min-w-0 border-t border-border pt-3">
              <Link to="/politica-editorial" className={link}>{tr("Política editorial")}</Link>
              <p className={text}>{tr("Independencia, pluralismo y rigor periodístico, con una separación clara entre noticias, análisis y opinión.")}</p>
            </li>
            <li className="min-w-0 border-t border-border pt-3">
              <Link to="/politica-de-verificacion" className={link}>{tr("Verificación de información")}</Link>
              <p className={text}>{tr("Prioridad a fuentes primarias y contraste de información. Cuando sólo existe una fuente, se identifica y se enlaza al original.")}</p>
            </li>
            <li className="min-w-0 border-t border-border pt-3">
              <Link to="/politica-de-correcciones" className={link}>{tr("Correcciones")}</Link>
              <p className={text}>{tr("Corrección transparente de errores de hecho, fechas de actualización visibles y notas del editor para errores relevantes.")}</p>
            </li>
            <li className="min-w-0 border-t border-border pt-3">
              <Link to="/politica-ia" className={link}>{tr("Uso de IA")}</Link>
              <p className={text}>{tr("Usamos IA únicamente para traducir noticias propias al inglés y al portugués.")}{" "}{tr("Automatización editorial sin IA: el motor RSS organiza fuentes identificadas mediante reglas locales. La generación de textos e imágenes con IA está desactivada.")}</p>
            </li>
          </ul>
        </nav>
      </main>
      <SiteFooter />
    </div>
  );
}