import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const URL = "https://deldeporte.com/politica-editorial";

export const Route = createFileRoute("/politica-editorial")({
  head: () => ({
    meta: [
      { title: "Política editorial — DelDeporte.com" },
      { name: "description", content: "Principios editoriales de DelDeporte.com: independencia, pluralismo, transparencia y rigor periodístico en cada cobertura deportiva." },
      { property: "og:title", content: "Política editorial — DelDeporte.com" },
      { property: "og:description", content: "Cómo elegimos, escribimos y publicamos nuestras noticias deportivas." },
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
      <article className="mx-auto max-w-3xl px-4 py-12 prose-like">
        <h1 className="font-display text-4xl md:text-5xl">Política editorial</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Estos principios guían el trabajo diario de toda la redacción de DelDeporte.com.
        </p>

        <h2 className="mt-10 font-display text-2xl">1. Independencia</h2>
        <p className="mt-3">Nuestra cobertura no está condicionada por anunciantes, patrocinadores, clubes, federaciones, marcas ni partidos políticos. La pauta publicitaria se identifica siempre como tal y se mantiene separada de la línea editorial.</p>

        <h2 className="mt-8 font-display text-2xl">2. Rigor y verificación</h2>
        <p className="mt-3">Buscamos contrastar cada información con una segunda fuente; cuando sólo existe una, la nota lo indica en su ficha de fuentes, prioriza fuentes primarias (clubes, federaciones, jugadores, comunicados oficiales) y se publica con la atribución correspondiente. Ver nuestra <Link to="/politica-de-verificacion" className="text-primary underline">política de verificación</Link>.</p>

        <h2 className="mt-8 font-display text-2xl">3. Pluralismo</h2>
        <p className="mt-3">Damos espacio a distintas voces, equipos y ligas. No favorecemos a un club o jugador en particular y separamos claramente noticia, análisis y opinión.</p>

        <h2 className="mt-8 font-display text-2xl">4. Diferenciación de géneros</h2>
        <ul className="mt-3 list-disc pl-5">
          <li><strong>Noticia / última hora</strong>: hechos verificados, sin interpretación.</li>
          <li><strong>Crónica</strong>: relato firmado de un partido o evento.</li>
          <li><strong>Análisis</strong>: interpretación de datos y contexto.</li>
          <li><strong>Opinión / columna</strong>: punto de vista personal del autor, claramente marcado.</li>
          <li><strong>Entrevista</strong>: declaraciones textuales identificadas.</li>
          <li><strong>Reportaje</strong>: investigación de fondo con múltiples fuentes.</li>
        </ul>

        <h2 className="mt-8 font-display text-2xl">5. Autoría</h2>
        <p className="mt-3">Cada artículo se firma con el autor o equipo responsable. Los contenidos colectivos llevan la firma "Redacción DelDeporte". Las opiniones se firman con nombre propio.</p>

        <h2 className="mt-8 font-display text-2xl">6. Correcciones</h2>
        <p className="mt-3">Los errores se corrigen de manera transparente. Ver <Link to="/politica-de-correcciones" className="text-primary underline">política de correcciones</Link>.</p>

        <h2 className="mt-8 font-display text-2xl">7. Inteligencia artificial</h2>
        <p className="mt-3">La generación de textos e imágenes con IA está desactivada. Nuestro motor RSS organiza información de fuentes identificadas mediante reglas editoriales locales y controles de actualidad, atribución, originalidad y duplicados. Priorizamos la UEFA Champions League, América, Chivas, Real Madrid y Barcelona, con cobertura de fútbol femenil y otras disciplinas. El objetivo es publicar 80 noticias diarias, con ciclos cada media hora, siempre que exista información nueva y verificable. Mantenemos un tono profesional, respetuoso y constructivo, también al informar derrotas, lesiones y errores. Ver <Link to="/politica-ia" className="text-primary underline">política de automatización</Link>.</p>
      </article>
      <SiteFooter />
    </div>
  );
}