import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const URL = "https://deldeporte.com/politica-de-correcciones";

export const Route = createFileRoute("/politica-de-correcciones")({
  head: () => ({
    meta: [
      { title: "Política de correcciones — DelDeporte.com" },
      { name: "description", content: "Cómo corregimos los errores en DelDeporte.com: transparencia, trazabilidad y respuesta rápida ante imprecisiones." },
      { property: "og:title", content: "Política de correcciones — DelDeporte.com" },
      { property: "og:description", content: "Nuestro proceso público para corregir errores, actualizar información y marcar versiones revisadas." },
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
        <h1 className="font-display text-4xl md:text-5xl">Política de correcciones</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          En DelDeporte.com asumimos que el error es humano, pero la corrección debe ser sistemática y pública.
        </p>

        <h2 className="mt-10 font-display text-2xl">¿Cuándo corregimos?</h2>
        <p className="mt-3">Corregimos siempre que detectamos —por iniciativa propia o por aviso de un lector, fuente o protagonista— un error de hecho: nombres, marcadores, fechas, cargos, alineaciones, cifras, citas textuales o atribuciones.</p>

        <h2 className="mt-8 font-display text-2xl">¿Cómo lo marcamos?</h2>
        <ul className="mt-3 list-disc pl-5">
          <li>Cada nota corregida muestra una <strong>fecha de actualización</strong> visible.</li>
          <li>Si el error es relevante, añadimos una <strong>nota del editor</strong> al final del artículo explicando qué se corrigió.</li>
          <li>Si el titular cambia, se conserva el slug original y se actualiza el <code>dateModified</code> en los datos estructurados <code>NewsArticle</code>.</li>
          <li>No borramos contenido publicado salvo por motivos legales, de seguridad o de protección de víctimas.</li>
        </ul>

        <h2 className="mt-8 font-display text-2xl">¿Cómo reportar un error?</h2>
        <p className="mt-3">Escríbenos a <a className="text-primary underline" href="mailto:correcciones@deldeporte.com">correcciones@deldeporte.com</a> indicando la URL del artículo, el error detectado y, si es posible, la fuente correcta. Respondemos en menos de 24 horas hábiles.</p>

        <h2 className="mt-8 font-display text-2xl">Derecho de réplica</h2>
        <p className="mt-3">Cualquier persona o entidad mencionada en una nota puede solicitar publicar una réplica proporcional. La evaluamos en un máximo de 48 horas y, si procede, la publicamos enlazada desde el artículo original.</p>
      </article>
      <SiteFooter />
    </div>
  );
}