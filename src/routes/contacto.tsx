import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import logoVertical from "@/assets/deldeporte-logo-vertical.png.asset.json";

const URL = "https://deldeporte.com/contacto";

export const Route = createFileRoute("/contacto")({
  head: () => ({
    meta: [
      { title: "Contacto — DelDeporte.com" },
      { name: "description", content: "Canales oficiales de contacto con la redacción de DelDeporte.com: correo editorial, comercial y redes sociales." },
      { property: "og:title", content: "Contacto — DelDeporte.com" },
      { property: "og:description", content: "Escríbenos a la redacción, al equipo comercial o síguenos en nuestras redes oficiales." },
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
        <img src={logoVertical.url} alt="DelDeporte.com" className="mx-auto mb-8 h-36 w-full object-contain sm:h-44" />
        <h1 className="font-display text-4xl md:text-5xl">Contacto</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Estos son nuestros canales oficiales. Si quieres reportar un error, escríbenos al correo
          editorial; revisamos cada mensaje en menos de 24 horas hábiles.
        </p>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="rounded-lg border border-border p-5">
            <h2 className="font-display text-xl">Contacto general</h2>
            <p className="mt-2 text-sm text-muted-foreground">Consultas, sugerencias periodísticas, primicias y correcciones.</p>
            <a href="mailto:contacto@deldeporte.com" className="mt-3 inline-block text-primary underline">contacto@deldeporte.com</a>
          </div>
          <div className="rounded-lg border border-border p-5">
            <h2 className="font-display text-xl">Redes sociales</h2>
            <ul className="mt-2 space-y-1 text-sm">
              <li><a className="text-primary underline" href="https://www.instagram.com/deldeporte.oficial/" target="_blank" rel="noreferrer noopener">Instagram — @deldeporte.oficial</a></li>
              <li><a className="text-primary underline" href="https://www.tiktok.com/@deldeporte" target="_blank" rel="noreferrer noopener">TikTok — @deldeporte</a></li>
            </ul>
          </div>
        </div>

        <h2 className="mt-12 font-display text-2xl">Razón social</h2>
        <p className="mt-3 text-base text-foreground/90">
          <strong>DelDeporte Media</strong> — País de redacción: <strong>México</strong><br />
          Sitio web: <a className="text-primary underline" href="https://deldeporte.com">deldeporte.com</a>
        </p>
      </article>
      <SiteFooter />
    </div>
  );
}