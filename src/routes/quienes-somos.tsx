import { TalentBanner } from "@/components/TalentBanner";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import logoVertical from "@/assets/deldeporte-logo-vertical.png.asset.json";

const URL = "https://deldeporte.com/quienes-somos";

export const Route = createFileRoute("/quienes-somos")({
  head: () => ({
    meta: [
      { title: "Quiénes somos — DelDeporte.com" },
      { name: "description", content: "DelDeporte.com es un medio periodístico deportivo digital con cobertura del fútbol global, Fórmula 1 y los principales deportes del mundo." },
      { property: "og:title", content: "Quiénes somos — DelDeporte.com" },
      { property: "og:description", content: "Medio periodístico deportivo digital independiente. Conoce nuestra misión, nuestro equipo editorial y nuestros valores." },
      { property: "og:url", content: URL },
    ],
    links: [{ rel: "canonical", href: URL }],
  }),
  component: Page,
});

function Page() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <article className="mx-auto max-w-3xl px-4 py-12">
        <img src={logoVertical.url} alt="DelDeporte.com" className="mx-auto mb-8 h-40 w-full object-contain sm:h-48" />
        <h1 className="font-display text-4xl md:text-5xl text-balance">Quiénes somos</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          DelDeporte.com es un medio periodístico deportivo digital fundado para informar, analizar y
          acompañar a la afición global del deporte las 24 horas del día.
        </p>

        <h2 className="mt-10 font-display text-2xl">Nuestra misión</h2>
        <p className="mt-3 text-base leading-relaxed text-foreground/90">
          Producir periodismo deportivo independiente, verificado y de calidad, con coberturas en
          vivo, crónicas, entrevistas, reportajes y análisis del fútbol
          internacional, la Fórmula 1, la NBA, la NFL, el tenis y el motociclismo.
        </p>

        <h2 className="mt-10 font-display text-2xl">Razón social</h2>
        <p className="mt-3 text-base leading-relaxed text-foreground/90">
          <strong>DelDeporte Media</strong> · Sitio: <a className="text-primary underline" href="https://deldeporte.com">deldeporte.com</a>
          <br />Responsable editorial: <Link to="/autor/steven-cudriz" className="text-primary underline">Steven Cudriz</Link> — contacto@deldeporte.com.
        </p>

        <h2 className="mt-10 font-display text-2xl">Equipo editorial</h2>
        <ul className="mt-3 space-y-3 text-base text-foreground/90">
          <li><Link to="/autor/steven-cudriz" className="text-primary underline"><strong>Steven Cudriz</strong></Link> — Editor y redactor jefe. Define la línea informativa, coordina la mesa de tiempo real y firma la cobertura de fútbol internacional y F1.</li>
          <li><a href="/corresponsales" className="text-primary underline">Red de corresponsales</a> · Firmas, ciudades y proyectos de cobertura propia.</li>
          <li><strong>Verificación y automatización.</strong> Buscamos contrastar los hechos con otra fuente. Cuando la información procede de un solo medio, lo identificamos y enlazamos. Los resúmenes automatizados de terceros se distinguen de las coberturas propias. Consulta nuestra <a className="underline" href="/politica-de-verificacion">política de verificación</a> o <a className="underline" href="/politica-de-correcciones">solicita una corrección</a>.</li>
        </ul>

        <h2 className="mt-10 font-display text-2xl">Contacto</h2>
        <p className="mt-3 text-base leading-relaxed text-foreground/90">
          Para contactarnos, visita la página de <Link to="/contacto" className="text-primary underline">contacto</Link>.
        </p>

        <h2 className="mt-10 font-display text-2xl">Nuestras políticas</h2>
        <ul className="mt-3 list-disc pl-5 space-y-1 text-base">
          <li><Link to="/politica-editorial" className="text-primary underline">Política editorial</Link></li>
          <li><Link to="/politica-de-verificacion" className="text-primary underline">Política de verificación</Link></li>
          <li><Link to="/politica-de-correcciones" className="text-primary underline">Política de correcciones</Link></li>
          <li><Link to="/politica-ia" className="text-primary underline">Uso de inteligencia artificial</Link></li>
          <li><Link to="/politica-de-privacidad" className="text-primary underline">Política de privacidad</Link></li>
          <li><Link to="/terminos-de-servicio" className="text-primary underline">Términos de servicio</Link></li>
        </ul>
        <TalentBanner origin="quienes-somos" />
      </article>
      <SiteFooter />
    </div>
  );
}