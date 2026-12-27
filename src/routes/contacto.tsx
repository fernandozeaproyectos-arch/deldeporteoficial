import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import logoVertical from "@/assets/deldeporte-logo-vertical.png.asset.json";

const URL = "https://deldeporte.com/contacto";

export const Route = createFileRoute("/contacto")({
  head: () => ({
    meta: [
      { title: tr("Contacto — DelDeporte.com") },
      { name: "description", content: tr("Canales oficiales de contacto con la redacción de DelDeporte.com: correo editorial, comercial y redes sociales.") },
      { property: "og:title", content: tr("Contacto — DelDeporte.com") },
      { property: "og:description", content: tr("Escríbenos a la redacción, al equipo comercial o síguenos en nuestras redes oficiales.") },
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
        <img src={logoVertical.url} alt="DelDeporte.com" className="mx-auto mb-8 h-36 w-full object-contain sm:h-44" />
        <h1 className="font-display text-4xl md:text-5xl">{tr("Contacto")}</h1>
        <p className="mt-4 text-lg text-muted-foreground">{tr("Estos son nuestros canales oficiales. Si quieres reportar un error, escríbenos al correo editorial; revisamos cada mensaje en menos de 24 horas hábiles.")}</p>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="rounded-lg border border-border p-5">
            <h2 className="font-display text-xl">{tr("Contacto general")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{tr("Consultas, sugerencias periodísticas, primicias y correcciones.")}</p>
            <a href="mailto:contacto@deldeporte.com" className="mt-3 inline-block text-primary underline">{tr("contacto@deldeporte.com")}</a>
          </div>
          <div className="rounded-lg border border-border p-5">
            <h2 className="font-display text-xl">{tr("Redes sociales")}</h2>
            <ul className="mt-2 space-y-1 text-sm">
              <li><a className="text-primary underline" href="https://www.instagram.com/deldeporte.oficial/" target="_blank" rel="noreferrer noopener">{tr("Instagram — @deldeporte.oficial")}</a></li>
              <li><a className="text-primary underline" href="https://www.tiktok.com/@deldeporte" target="_blank" rel="noreferrer noopener">{tr("TikTok — @deldeporte")}</a></li>
            </ul>
          </div>
        </div>

        <h2 className="mt-12 font-display text-2xl">{tr("Razón social")}</h2>
        <p className="mt-3 text-base text-foreground/90">
          <strong>{tr("DelDeporte Media")}</strong>{tr(" — País de redacción: ")}<strong>{tr("México")}</strong><br />{tr("Sitio web: ")}<a className="text-primary underline" href="https://deldeporte.com">{tr("deldeporte.com")}</a>
        </p>
      </article>
      <SiteFooter />
    </div>
  );
}