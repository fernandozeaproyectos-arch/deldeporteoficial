import { lp } from "@/lib/i18n/paths";
import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import { TalentBanner } from "@/components/TalentBanner";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import logoVertical from "@/assets/deldeporte-logo-vertical.png.asset.json";

const URL = "https://deldeporte.com/quienes-somos";

export const Route = createFileRoute("/quienes-somos")({
  head: () => ({
    meta: [
      { title: tr("Quiénes somos — DelDeporte.com") },
      { name: "description", content: tr("DelDeporte.com es un medio periodístico deportivo digital con cobertura del fútbol global, Fórmula 1 y los principales deportes del mundo.") },
      { property: "og:title", content: tr("Quiénes somos — DelDeporte.com") },
      { property: "og:description", content: tr("Medio periodístico deportivo digital independiente. Conoce nuestra misión, nuestro equipo editorial y nuestros valores.") },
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
        <img src={logoVertical.url} alt="DelDeporte.com" className="mx-auto mb-8 h-40 w-full object-contain sm:h-48" />
        <h1 className="font-display text-4xl md:text-5xl text-balance">{tr("Quiénes somos")}</h1>
        <p className="mt-4 text-lg text-muted-foreground">{tr("DelDeporte.com es un medio periodístico deportivo digital fundado para informar, analizar y acompañar a la afición global del deporte las 24 horas del día.")}</p>

        <h2 className="mt-10 font-display text-2xl">{tr("Nuestra misión")}</h2>
        <p className="mt-3 text-base leading-relaxed text-foreground/90">{tr("Producir periodismo deportivo independiente, verificado y de calidad, con coberturas en vivo, crónicas, entrevistas, reportajes y análisis del fútbol internacional, la Fórmula 1, la NBA, la NFL, el tenis y el motociclismo.")}</p>

        <h2 className="mt-10 font-display text-2xl">{tr("Razón social")}</h2>
        <p className="mt-3 text-base leading-relaxed text-foreground/90">
          <strong>{tr("DelDeporte Media")}</strong>{tr(" · Sitio: ")}<a className="text-primary underline" href="https://deldeporte.com">{tr("deldeporte.com")}</a>
          <br />{tr("Responsable editorial: ")}<Link to="/autor/steven-cudriz" className="text-primary underline">{tr("Steven Cudriz")}</Link>{tr(" — contacto@deldeporte.com.")}</p>

        <h2 className="mt-10 font-display text-2xl">{tr("Equipo editorial")}</h2>
        <ul className="mt-3 space-y-3 text-base text-foreground/90">
          <li><Link to="/autor/steven-cudriz" className="text-primary underline"><strong>{tr("Steven Cudriz")}</strong></Link>{tr(" — Editor y redactor jefe. Define la línea informativa, coordina la mesa de tiempo real y firma la cobertura de fútbol internacional y F1.")}</li>
          <li><a href={lp("/corresponsales")} className="text-primary underline">{tr("Red de corresponsales")}</a>{tr(" · Firmas, ciudades y proyectos de cobertura propia.")}</li>
          <li><strong>{tr("Verificación y automatización.")}</strong>{tr(" Buscamos contrastar los hechos con otra fuente. Cuando la información procede de un solo medio, lo identificamos y enlazamos. Los resúmenes automatizados de terceros se distinguen de las coberturas propias. Consulta nuestra ")}<a className="underline" href={lp("/politica-de-verificacion")}>{tr("política de verificación")}</a> o <a className="underline" href={lp("/politica-de-correcciones")}>{tr("solicita una corrección")}</a>.</li>
        </ul>

        <h2 className="mt-10 font-display text-2xl">{tr("Contacto")}</h2>
        <p className="mt-3 text-base leading-relaxed text-foreground/90">{tr("Para contactarnos, visita la página de ")}<Link to="/contacto" className="text-primary underline">{tr("contacto")}</Link>.
        </p>

        <h2 className="mt-10 font-display text-2xl">{tr("Nuestras políticas")}</h2>
        <ul className="mt-3 list-disc pl-5 space-y-1 text-base">
          <li><Link to="/politica-editorial" className="text-primary underline">{tr("Política editorial")}</Link></li>
          <li><Link to="/politica-de-verificacion" className="text-primary underline">{tr("Política de verificación")}</Link></li>
          <li><Link to="/politica-de-correcciones" className="text-primary underline">{tr("Política de correcciones")}</Link></li>
          <li><Link to="/politica-ia" className="text-primary underline">{tr("Uso de inteligencia artificial")}</Link></li>
          <li><Link to="/politica-de-privacidad" className="text-primary underline">{tr("Política de privacidad")}</Link></li>
          <li><Link to="/terminos-de-servicio" className="text-primary underline">{tr("Términos de servicio")}</Link></li>
        </ul>
        <TalentBanner origin="quienes-somos" />
      </article>
      <SiteFooter />
    </div>
  );
}