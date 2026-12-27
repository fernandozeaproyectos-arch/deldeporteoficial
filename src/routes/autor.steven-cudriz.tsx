import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import {editorArticles} from "@/lib/articles.functions";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import isotipo from "@/assets/deldeporte-isotipo-oficial.jpeg.asset.json";

const URL = "https://deldeporte.com/autor/steven-cudriz";
const AVATAR = new globalThis.URL(isotipo.url, "https://deldeporte.com").href;

export const Route = createFileRoute("/autor/steven-cudriz")({
  loader:()=>editorArticles(),
  head: () => ({
    meta: [
      { title: tr("Steven Cudriz — Editor y redactor jefe · DelDeporte.com") },
      {
        name: "description",
        content:
          tr("Steven Cudriz es editor y redactor jefe de DelDeporte.com. Cobertura de fútbol internacional, Fórmula 1 y grandes competencias deportivas."),
      },
      { property: "og:title", content: tr("Steven Cudriz — Editor y redactor jefe") },
      { property: "og:description", content: tr("Perfil del editor responsable de DelDeporte.com.") },
      { property: "og:url", content: pageUrl(URL) },
      { property: "og:type", content: "profile" },
    ],
    links: pageLinks(URL),
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Person",
          name: tr("Steven Cudriz"),
          jobTitle: tr("Editor y redactor jefe"),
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
            { "@type": "ListItem", position: 1, name: tr("Inicio"), item: "https://deldeporte.com/" },
            { "@type": "ListItem", position: 2, name: tr("Autores"), item: "https://deldeporte.com/autor/steven-cudriz" },
            { "@type": "ListItem", position: 3, name: tr("Steven Cudriz"), item: URL },
          ],
        }),
      },
    ],
  }),
  component: AuthorPage,
});

function AuthorPage() {
  const posts=Route.useLoaderData();
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <article className="mx-auto max-w-3xl px-4 py-12">
        <nav aria-label={tr("Ruta")} className="mb-6 text-xs uppercase tracking-widest text-muted-foreground">
          <Link to="/" className="hover:text-foreground">{tr("Inicio")}</Link>
          <span className="mx-2">/</span>
          <span className="text-foreground">{tr("Steven Cudriz")}</span>
        </nav>

        <div className="flex flex-col items-start gap-6 md:flex-row md:items-center">
          <img
            src={isotipo.url}
            alt={tr("Steven Cudriz")}
            className="h-28 w-28 rounded-full border border-border object-contain bg-background p-2"
          />
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.3em] text-primary">{tr("Redacción")}</div>
            <h1 className="mt-1 font-display text-4xl md:text-5xl text-balance">{tr("Steven Cudriz")}</h1>
            <p className="mt-2 text-lg text-muted-foreground">{tr("Editor y redactor jefe de DelDeporte.com")}</p>
          </div>
        </div>

        <h2 className="mt-10 font-display text-2xl">{tr("Sobre Steven")}</h2>
        <p className="mt-3 text-base leading-relaxed text-foreground/90">{tr("Steven Cudriz lidera la redacción de DelDeporte.com. Es responsable de la línea editorial, la cobertura del fútbol internacional, la Fórmula 1 y las grandes competencias deportivas globales. Supervisa la mesa de tiempo real, coordina crónicas, análisis y reportajes, y aplica los estándares de verificación y correcciones del medio.")}</p>

        <h2 className="mt-10 font-display text-2xl">{tr("Áreas de cobertura")}</h2>
        <ul className="mt-3 list-disc pl-5 space-y-1 text-base text-foreground/90">
          <li>{tr("Selecciones nacionales y competiciones internacionales")}</li>
          <li>{tr("Fútbol europeo, sudamericano y de la Concacaf")}</li>
          <li>{tr("Fórmula 1")}</li>
          <li>{tr("NBA, NFL, tenis y motociclismo")}</li>
        </ul>

        {!!posts.length && <section><h2 className="mt-10 font-display text-2xl">{tr("Últimas publicaciones firmadas")}</h2><ul className="mt-3 grid gap-3">{posts.map(a=><li key={a.slug}><Link to="/noticia/$slug" params={{slug:a.slug}} className="text-primary underline">{a.title}</Link></li>)}</ul></section>}
        <h2 className="mt-10 font-display text-2xl">{tr("Contacto")}</h2>
        <p className="mt-3 text-base leading-relaxed text-foreground/90">{tr("Escríbele a ")}<a className="text-primary underline" href="mailto:contacto@deldeporte.com">{tr("contacto@deldeporte.com")}</a>{tr(" o revisa nuestras ")}<Link to="/politica-editorial" className="text-primary underline">{tr("políticas editoriales")}</Link>
          {" "}y{" "}
          <Link to="/politica-de-correcciones" className="text-primary underline">{tr("política de correcciones")}</Link>.
        </p>
      </article>
      <SiteFooter />
    </div>
  );
}
