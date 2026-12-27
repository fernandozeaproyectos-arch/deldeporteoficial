import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const URL = "https://deldeporte.com/politica-editorial";

export const Route = createFileRoute("/politica-editorial")({
  head: () => ({
    meta: [
      { title: tr("Política editorial — DelDeporte.com") },
      { name: "description", content: tr("Principios editoriales de DelDeporte.com: independencia, pluralismo, transparencia y rigor periodístico en cada cobertura deportiva.") },
      { property: "og:title", content: tr("Política editorial — DelDeporte.com") },
      { property: "og:description", content: tr("Cómo elegimos, escribimos y publicamos nuestras noticias deportivas.") },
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
      <article className="mx-auto max-w-3xl px-4 py-12 prose-like">
        <h1 className="font-display text-4xl md:text-5xl">{tr("Política editorial")}</h1>
        <p className="mt-4 text-lg text-muted-foreground">{tr("Estos principios guían el trabajo diario de toda la redacción de DelDeporte.com.")}</p>

        <h2 className="mt-10 font-display text-2xl">{tr("1. Independencia")}</h2>
        <p className="mt-3">{tr("Nuestra cobertura no está condicionada por anunciantes, patrocinadores, clubes, federaciones, marcas ni partidos políticos. La pauta publicitaria se identifica siempre como tal y se mantiene separada de la línea editorial.")}</p>

        <h2 className="mt-8 font-display text-2xl">{tr("2. Rigor y verificación")}</h2>
        <p className="mt-3">{tr("Buscamos contrastar cada información con una segunda fuente; cuando sólo existe una, la nota lo indica en su ficha de fuentes, prioriza fuentes primarias (clubes, federaciones, jugadores, comunicados oficiales) y se publica con la atribución correspondiente. Ver nuestra ")}<Link to="/politica-de-verificacion" className="text-primary underline">{tr("política de verificación")}</Link>.</p>

        <h2 className="mt-8 font-display text-2xl">{tr("3. Pluralismo")}</h2>
        <p className="mt-3">{tr("Damos espacio a distintas voces, equipos y ligas. No favorecemos a un club o jugador en particular y separamos claramente noticia, análisis y opinión.")}</p>

        <h2 className="mt-8 font-display text-2xl">{tr("4. Diferenciación de géneros")}</h2>
        <ul className="mt-3 list-disc pl-5">
          <li><strong>{tr("Noticia / última hora")}</strong>{tr(": hechos verificados, sin interpretación.")}</li>
          <li><strong>{tr("Crónica")}</strong>{tr(": relato firmado de un partido o evento.")}</li>
          <li><strong>{tr("Análisis")}</strong>{tr(": interpretación de datos y contexto.")}</li>
          <li><strong>{tr("Opinión / columna")}</strong>{tr(": punto de vista personal del autor, claramente marcado.")}</li>
          <li><strong>{tr("Entrevista")}</strong>{tr(": declaraciones textuales identificadas.")}</li>
          <li><strong>{tr("Reportaje")}</strong>{tr(": investigación de fondo con múltiples fuentes.")}</li>
        </ul>

        <h2 className="mt-8 font-display text-2xl">{tr("5. Autoría")}</h2>
        <p className="mt-3">{tr("Cada artículo se firma con el autor o equipo responsable. Los contenidos colectivos llevan la firma \"Redacción DelDeporte\". Las opiniones se firman con nombre propio.")}</p>

        <h2 className="mt-8 font-display text-2xl">{tr("6. Correcciones")}</h2>
        <p className="mt-3">{tr("Los errores se corrigen de manera transparente. Ver ")}<Link to="/politica-de-correcciones" className="text-primary underline">{tr("política de correcciones")}</Link>.</p>

        <h2 className="mt-8 font-display text-2xl">{tr("7. Inteligencia artificial")}</h2>
        <p className="mt-3">{tr("La generación de textos e imágenes con IA está desactivada. Nuestro motor RSS organiza información de fuentes identificadas mediante reglas editoriales locales y controles de actualidad, atribución, originalidad y duplicados. Priorizamos la UEFA Champions League, América, Chivas, Real Madrid y Barcelona, con cobertura de fútbol femenil y otras disciplinas. Publicamos de forma continua, sin cuotas diarias ni cupos por ciclo, siempre que exista información nueva y verificable. Mantenemos un tono profesional, respetuoso y constructivo, también al informar derrotas, lesiones y errores. Ver ")}<Link to="/politica-ia" className="text-primary underline">{tr("política de automatización")}</Link>.</p>
      </article>
      <SiteFooter />
    </div>
  );
}