import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const URL = "https://deldeporte.com/autor/steven-cudriz";
const AVATAR = "https://deldeporte.com/__l5e/assets-v1/279adba1-b317-40c5-b60c-3c7b1caeb12a/logo-google-news-square.png";

export const Route = createFileRoute("/autor/steven-cudriz")({
  head: () => ({
    meta: [
      { title: "Steven Cudriz — Editor y redactor jefe · DelDeporte.com" },
      {
        name: "description",
        content:
          "Steven Cudriz es editor y redactor jefe de DelDeporte.com. Cobertura del Mundial FIFA 2026, fútbol internacional, Fórmula 1 y grandes competencias deportivas.",
      },
      { property: "og:title", content: "Steven Cudriz — Editor y redactor jefe" },
      { property: "og:description", content: "Perfil del editor responsable de DelDeporte.com." },
      { property: "og:url", content: URL },
      { property: "og:type", content: "profile" },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Person",
          name: "Steven Cudriz",
          jobTitle: "Editor y redactor jefe",
          url: URL,
          image: AVATAR,
          email: "mailto:contacto@deldeporte.com",
          worksFor: {
            "@type": "NewsMediaOrganization",
            name: "DelDeporte.com",
            url: "https://deldeporte.com",
          },
          sameAs: [
            "https://www.instagram.com/deldeporte.oficial/",
            "https://www.tiktok.com/@deldeporte",
          ],
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Inicio", item: "https://deldeporte.com/" },
            { "@type": "ListItem", position: 2, name: "Autores", item: "https://deldeporte.com/autor/steven-cudriz" },
            { "@type": "ListItem", position: 3, name: "Steven Cudriz", item: URL },
          ],
        }),
      },
    ],
  }),
  component: AuthorPage,
});

function AuthorPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <article className="mx-auto max-w-3xl px-4 py-12">
        <nav aria-label="Ruta" className="mb-6 text-xs uppercase tracking-widest text-muted-foreground">
          <Link to="/" className="hover:text-foreground">Inicio</Link>
          <span className="mx-2">/</span>
          <span className="text-foreground">Steven Cudriz</span>
        </nav>

        <div className="flex flex-col items-start gap-6 md:flex-row md:items-center">
          <img
            src={AVATAR}
            alt="Steven Cudriz"
            className="h-28 w-28 rounded-full border border-border object-contain bg-white p-2"
          />
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.3em] text-primary">Redacción</div>
            <h1 className="mt-1 font-display text-4xl md:text-5xl text-balance">Steven Cudriz</h1>
            <p className="mt-2 text-lg text-muted-foreground">
              Editor y redactor jefe de DelDeporte.com
            </p>
          </div>
        </div>

        <h2 className="mt-10 font-display text-2xl">Sobre Steven</h2>
        <p className="mt-3 text-base leading-relaxed text-foreground/90">
          Steven Cudriz lidera la redacción de DelDeporte.com. Es responsable de la línea
          editorial, la cobertura del Mundial FIFA 2026, el fútbol internacional, la Fórmula 1 y
          las grandes competencias deportivas globales. Supervisa la mesa de tiempo real, coordina
          crónicas, análisis y reportajes, y aplica los estándares de verificación y
          correcciones del medio.
        </p>

        <h2 className="mt-10 font-display text-2xl">Áreas de cobertura</h2>
        <ul className="mt-3 list-disc pl-5 space-y-1 text-base text-foreground/90">
          <li>Mundial FIFA 2026 y selecciones nacionales</li>
          <li>Fútbol europeo, sudamericano y de la Concacaf</li>
          <li>Fórmula 1</li>
          <li>NBA, NFL, tenis y motociclismo</li>
        </ul>

        <h2 className="mt-10 font-display text-2xl">Contacto</h2>
        <p className="mt-3 text-base leading-relaxed text-foreground/90">
          Escríbele a <a className="text-primary underline" href="mailto:contacto@deldeporte.com">contacto@deldeporte.com</a>
          {" "}o revisa nuestras{" "}
          <Link to="/politica-editorial" className="text-primary underline">políticas editoriales</Link>
          {" "}y{" "}
          <Link to="/politica-de-correcciones" className="text-primary underline">política de correcciones</Link>.
        </p>
      </article>
      <SiteFooter />
    </div>
  );
}
