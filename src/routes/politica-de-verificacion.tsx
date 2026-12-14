import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const URL = "https://deldeporte.com/politica-de-verificacion";

export const Route = createFileRoute("/politica-de-verificacion")({
  head: () => ({
    meta: [
      { title: "Política de verificación — DelDeporte.com" },
      { name: "description", content: "Cómo verifica DelDeporte.com cada noticia antes de publicarla: fuentes primarias, contraste y trazabilidad." },
      { property: "og:title", content: "Política de verificación — DelDeporte.com" },
      { property: "og:description", content: "Nuestro proceso editorial para contrastar fuentes, validar datos e identificar desinformación." },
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
        <h1 className="font-display text-4xl md:text-5xl">Política de verificación</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Antes de publicar, verificamos. Estos son los criterios que aplica nuestra mesa editorial.
        </p>

        <h2 className="mt-10 font-display text-2xl">Jerarquía de fuentes</h2>
        <ol className="mt-3 list-decimal pl-5">
          <li>Fuentes primarias: comunicados oficiales de clubes, federaciones, ligas y deportistas.</li>
          <li>Agencias internacionales de reconocida trayectoria.</li>
          <li>Medios deportivos de referencia con autor identificable.</li>
          <li>Redes sociales <em>verificadas</em> de protagonistas, siempre con captura y enlace.</li>
        </ol>
        <p className="mt-3">Rechazamos rumores anónimos, capturas sin contexto y cadenas de mensajería sin fuente original.</p>

        <h2 className="mt-8 font-display text-2xl">Contraste</h2>
        <p className="mt-3">Buscamos contrastar cada noticia con una segunda fuente independiente. Cuando sólo existe una fuente, la nota se publica identificándola de forma explícita y enlazando al original.</p>

        <h2 className="mt-8 font-display text-2xl">Datos numéricos</h2>
        <p className="mt-3">Marcadores, estadísticas, tiempos y récords se toman de las fuentes oficiales del organismo competente (FIFA, UEFA, FIA, NBA, NFL, ATP, WTA, Dorna). Cuando una cifra no es oficial, se indica el origen.</p>

        <h2 className="mt-8 font-display text-2xl">Imágenes y video</h2>
        <p className="mt-3">Registramos la procedencia de cada imagen y mostramos el crédito del medio o agencia de origen. El crédito identifica la procedencia de una fotografía. Para acreditar derechos o solicitar una revisión, escribe a contacto@deldeporte.com con el enlace de la nota. Las imágenes generadas por IA se etiquetan como tales.</p>

        <h2 className="mt-8 font-display text-2xl">Coberturas en vivo</h2>
        <p className="mt-3">En el marcador en directo trabajamos con feeds oficiales del proveedor del torneo. Los datos se ratifican en cuanto el organismo competente los publica. Si un dato preliminar resulta incorrecto, se actualiza con marca de hora.</p>
      </article>
      <SiteFooter />
    </div>
  );
}