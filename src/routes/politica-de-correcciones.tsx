import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const URL = "https://deldeporte.com/politica-de-correcciones";

export const Route = createFileRoute("/politica-de-correcciones")({
  head: () => ({
    meta: [
      { title: tr("Política de correcciones — DelDeporte.com") },
      { name: "description", content: tr("Cómo corregimos los errores en DelDeporte.com: transparencia, trazabilidad y respuesta rápida ante imprecisiones.") },
      { property: "og:title", content: tr("Política de correcciones — DelDeporte.com") },
      { property: "og:description", content: tr("Nuestro proceso público para corregir errores, actualizar información y marcar versiones revisadas.") },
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
        <h1 className="font-display text-4xl md:text-5xl">{tr("Política de correcciones")}</h1>
        <p className="mt-4 text-lg text-muted-foreground">{tr("En DelDeporte.com asumimos que el error es humano, pero la corrección debe ser sistemática y pública.")}</p>

        <h2 className="mt-10 font-display text-2xl">{tr("¿Cuándo corregimos?")}</h2>
        <p className="mt-3">{tr("Corregimos siempre que detectamos —por iniciativa propia o por aviso de un lector, fuente o protagonista— un error de hecho: nombres, marcadores, fechas, cargos, alineaciones, cifras, citas textuales o atribuciones.")}</p>

        <h2 className="mt-8 font-display text-2xl">{tr("¿Cómo lo marcamos?")}</h2>
        <ul className="mt-3 list-disc pl-5">
          <li>{tr("Cada nota corregida muestra una ")}<strong>{tr("fecha de actualización")}</strong>{tr(" visible.")}</li>
          <li>{tr("Si el error es relevante, añadimos una ")}<strong>{tr("nota del editor")}</strong>{tr(" al final del artículo explicando qué se corrigió.")}</li>
          <li>{tr("Si el titular cambia, se conserva el slug original y se actualiza el ")}<code>dateModified</code>{tr(" en los datos estructurados ")}<code>NewsArticle</code>.</li>
          <li>{tr("No borramos contenido publicado salvo por motivos legales, de seguridad o de protección de víctimas.")}</li>
        </ul>

        <h2 className="mt-8 font-display text-2xl">{tr("¿Cómo reportar un error?")}</h2>
        <p className="mt-3">{tr("Escríbenos a ")}<a className="text-primary underline" href="mailto:correcciones@deldeporte.com">{tr("correcciones@deldeporte.com")}</a>{tr(" indicando la URL del artículo, el error detectado y, si es posible, la fuente correcta. Respondemos en menos de 24 horas hábiles.")}</p>

        <h2 className="mt-8 font-display text-2xl">{tr("Derecho de réplica")}</h2>
        <p className="mt-3">{tr("Cualquier persona o entidad mencionada en una nota puede solicitar publicar una réplica proporcional. La evaluamos en un máximo de 48 horas y, si procede, la publicamos enlazada desde el artículo original.")}</p>
      </article>
      <SiteFooter />
    </div>
  );
}