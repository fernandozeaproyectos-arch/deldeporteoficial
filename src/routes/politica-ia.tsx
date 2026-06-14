import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const URL = "https://deldeporte.com/politica-ia";

export const Route = createFileRoute("/politica-ia")({
  head: () => ({
    meta: [
      { title: "Uso de inteligencia artificial — DelDeporte.com" },
      { name: "description", content: "Cómo usa DelDeporte.com la inteligencia artificial en su trabajo periodístico: límites, supervisión humana y transparencia." },
      { property: "og:title", content: "Uso de inteligencia artificial — DelDeporte.com" },
      { property: "og:description", content: "Nuestra declaración pública sobre el uso responsable de IA en redacción y publicación." },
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
        <h1 className="font-display text-4xl md:text-5xl">Uso de inteligencia artificial</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          En DelDeporte.com la IA es una herramienta de apoyo, no un sustituto del periodista. Esta política es pública y vinculante para toda la redacción.
        </p>

        <h2 className="mt-10 font-display text-2xl">Para qué usamos IA</h2>
        <ul className="mt-3 list-disc pl-5">
          <li>Generar borradores iniciales de noticias breves a partir de hechos verificados (resultados, eventos en vivo).</li>
          <li>Transcribir audio y video de ruedas de prensa.</li>
          <li>Sugerir titulares, subtítulos y resúmenes que un editor revisa antes de publicar.</li>
          <li>Asistir tareas técnicas: corrección ortográfica, traducción, etiquetado de imágenes, generación de metadatos SEO.</li>
          <li>Cobertura automatizada de partidos del Mundial 2026 a partir de eventos oficiales detectados en tiempo real (goles, tarjetas, VAR).</li>
        </ul>

        <h2 className="mt-8 font-display text-2xl">Para qué NO usamos IA</h2>
        <ul className="mt-3 list-disc pl-5">
          <li>No publicamos opinión, columnas ni análisis firmados como obra exclusiva de un modelo de IA.</li>
          <li>No inventamos declaraciones, citas, datos ni cifras.</li>
          <li>No publicamos imágenes generadas por IA como si fueran fotografías reales. Si una imagen es generada, se etiqueta como tal.</li>
        </ul>

        <h2 className="mt-8 font-display text-2xl">Supervisión humana</h2>
        <p className="mt-3">Todo contenido asistido por IA pasa por un editor humano antes de su publicación, con responsabilidad editorial completa. Los errores generados por la herramienta son tratados igual que cualquier otro error y corregidos según nuestra política de correcciones.</p>

        <h2 className="mt-8 font-display text-2xl">Transparencia</h2>
        <p className="mt-3">Cuando un artículo es producido principalmente con asistencia automatizada (por ejemplo, los flashes de eventos en vivo del Mundial 2026), se indica claramente en el cuerpo del texto. Los proveedores de modelos que utilizamos pueden actualizarse con el tiempo.</p>
      </article>
      <SiteFooter />
    </div>
  );
}