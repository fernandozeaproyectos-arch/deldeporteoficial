import {getTalentSettings} from "@/lib/talent.functions";
import { useTalent } from "@/lib/useTalent";
import { TalentForm } from "@/components/TalentForm";
import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Camera, Mic, PenLine, Video } from "lucide-react";

export const Route = createFileRoute("/talento")({
  loader:({context})=>context.queryClient.fetchQuery({queryKey:["talent-settings"],queryFn:()=>getTalentSettings()}),
  head: ({loaderData}) => ({
    meta: [
      ...(!loaderData?.enabled?[{name:"robots",content:"noindex,follow"}]:[]),
      { title: "Talento periodístico 2027 | DelDeporte" },
      { name: "description", content: "Conoce el programa de talento periodístico de DelDeporte." },
    ],
    links: [{ rel: "canonical", href: "https://deldeporte.com/talento" }],
  }),
  component: TalentPage,
});

export function TalentPage() {
  const { data } = useTalent();
  const areas = [
    {
      icon: PenLine,
      title: "Periodismo y comunicación",
      description: "Entrevistas, investigación, crónicas y reportajes originales.",
    },
    { icon: Camera, title: "Fotografía", description: "Narrativa visual y cobertura deportiva." },
    {
      icon: Video,
      title: "Producción audiovisual",
      description: "Video, edición y formatos digitales.",
    },
    {
      icon: Mic,
      title: "Comunicación deportiva",
      description: "Coberturas, análisis y experiencias con aficionados.",
    },
  ];
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <header className="rounded-lg bg-[#102037] p-7 text-white sm:p-12">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">
            DelDeporte · Talento 2027
          </p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl leading-tight [overflow-wrap:anywhere] sm:text-6xl">
            {data?.headline || "Tu futuro en el periodismo deportivo comienza aquí."}
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-slate-200">
            Buscamos estudiantes y jóvenes talentos interesados en aprender, crear contenido
            original y construir su portafolio profesional.
          </p>
          <a
            href="#participar"
            className="mt-6 inline-flex rounded-md bg-white px-5 py-3 font-bold text-[#102037]"
          >
            Conoce cómo participar
          </a>
        </header>
        <section className="mt-12">
          <h2 className="font-display text-3xl">Encuentra tu especialidad</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {areas.map(({ icon: Icon, title, description }) => (
              <article key={title} className="rounded-lg border border-border bg-card p-6">
                <Icon className="text-primary" aria-hidden />
                <h3 className="mt-3 font-display text-2xl">{title}</h3>
                <p className="mt-2 text-muted-foreground">{description}</p>
              </article>
            ))}
          </div>
          <p className="mt-5 text-muted-foreground">
            También nos interesan perfiles de mercadotecnia, diseño, gestión deportiva y carreras
            afines.
          </p>
        </section>
        <section className="mt-12 max-w-3xl">
          <h2 className="font-display text-3xl">Aprende creando</h2>
          <p className="mt-3 leading-relaxed">
            El programa busca impulsar la experiencia editorial, el periodismo digital, el uso
            responsable de inteligencia artificial y la creación de contenido propio. Las
            publicaciones con firma estarán sujetas a revisión editorial.
          </p>
          <p className="mt-3 text-muted-foreground">
            Modalidades y condiciones se acordarán durante la selección. Las acreditaciones,
            remuneración y liberación de prácticas no están garantizadas.
          </p>
        </section>
        <section id="participar" className="mt-12 rounded-lg border border-border p-6 sm:p-8">
          <h2 className="font-display text-3xl">Quiero formar parte del equipo</h2>
          <TalentForm />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
