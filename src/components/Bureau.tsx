import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { MapPin, ArrowUpRight, Play, Globe2, Newspaper } from "lucide-react";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { VideoEmbed } from "./VideoEmbed";
import { directory } from "@/lib/bureau.functions";
import type { Person, Series, Directory, Story } from "@/lib/bureau";
import { notFound } from "@tanstack/react-router";
import "./bureau.css";

const profile = (p: Person) => "/corresponsales/" + p.slug;
const project = (s: Series) => "/proyectos/" + s.slug;
const query = {
  queryKey: ["corresponsales"],
  queryFn: () => directory(),
  staleTime: 60000,
  retry: false,
};
export function BureauHome() {
  const { data } = useQuery(query);
  if (!data?.people.length) return null;
  const p = data.people.find((x) => x.slug === "el-kelbys") || data.people[0];
  const s = data.projects.find((x) => x.bureau === p.slug);
  return (
    <section className="bureau mx-auto mt-10 max-w-[1400px] px-4">
      <a
        className="mb-4 flex items-center gap-2 text-xl font-black uppercase"
        href="/corresponsales"
      >
        <Globe2 />
        Corresponsales <ArrowUpRight />
      </a>
      {data.demo && <Demo />}
      <Hero p={p} s={s} compact />
      <Cards
        stories={data.stories.filter((item) => item.bureau === p.slug).slice(0, 3)}
        demo={data.demo}
      />
    </section>
  );
}
function Demo() {
  return (
    <p className="bg-amber-100 text-amber-950 font-bold text-xs px-4 py-2">
      DEMOSTRACIÓN LOCAL · Textos e imágenes de ejemplo · Sin publicar
    </p>
  );
}
function Hero({ p, s, compact = false }: { p: Person; s?: Series; compact?: boolean }) {
  const href = s ? project(s) : profile(p);
  return (
    <div className="dispatch">
      <div className="relative z-10 max-w-3xl">
        <div className="flex items-center gap-2 uppercase tracking-[.16em] font-bold text-xs text-[#ffcf68]">
          <MapPin size={16} />
          {p.city} · {p.country}
        </div>
        <h2 className="font-black tracking-tight leading-[.98] text-4xl md:text-6xl mt-4">
          <a href={href}>{s?.name || p.name}</a>
        </h2>
        <p className="my-4 text-base text-white/85">
          {s ? s.description : "Corresponsal desde " + p.city}
        </p>
        {!compact && !s && <p className="mb-5 whitespace-pre-line">{p.bio}</p>}
        <div className="flex gap-3 flex-wrap items-center">
          {compact && (
            <a className="dispatch-button" href={href}>
              {s ? "Explorar el proyecto" : "Ver perfil"}{" "}
              <ArrowUpRight size={15} className="inline" aria-hidden="true" />
            </a>
          )}
          {s && (
            <a href={profile(p)} className="underline underline-offset-4">
              {p.name}
            </a>
          )}
          {!compact &&
            Object.entries({ Instagram: p.instagram, TikTok: p.tiktok, YouTube: p.youtube }).map(
              ([label, url]) =>
                url && (
                  <a key={label} href={url} rel="noopener noreferrer" className="font-bold text-sm">
                    {label} <ArrowUpRight size={15} className="inline" aria-hidden="true" />
                  </a>
                ),
            )}
        </div>
      </div>
      <div className="dispatch-avatar">
        {p.portrait ? (
          <img alt={p.name} src={p.portrait} />
        ) : (
          <span aria-label="Fotografía pendiente">
            {p.name
              .split(/\s+/)
              .slice(0, 2)
              .map((x) => x[0])
              .join("")}
          </span>
        )}
      </div>
    </div>
  );
}
function Cards({ stories, demo }: { stories: Story[]; demo: boolean }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 mt-6">
      {stories.map((a, i) => (
        <article key={a.id} className="min-w-0">
          {a.video_url ? (
            <VideoEmbed url={a.video_url} title={a.title} />
          ) : a.image_url ? (
            <img
              loading="lazy"
              className="aspect-video w-full object-cover rounded-lg"
              src={a.image_url}
              alt=""
            />
          ) : (
            <div className={"dispatch-placeholder hue" + (i % 3)}>
              {["Vídeo", "Short"].includes(a.kind) ? <Play size={50} /> : <Newspaper size={50} />}
            </div>
          )}
          <p className="mt-3 text-xs font-black uppercase tracking-widest text-primary">
            <a href={"/corresponsales/" + a.bureau}>{a.signature}</a> · {a.kind}{" "}
            {demo
              ? "· Demo"
              : a.published_at &&
                "· " + new Date(a.published_at).toLocaleDateString("es-ES", { timeZone: "UTC" })}
          </p>
          <h3 className="mt-2 text-xl font-extrabold leading-tight">
            {demo ? a.title : <a href={"/noticia/" + a.slug}>{a.title}</a>}
          </h3>
          <p className="mt-2 text-sm text-muted-foreground">{a.excerpt}</p>
        </article>
      ))}
    </div>
  );
}
export async function loadPage(slug?: string, isSeries = false) {
  const data = await directory();
  const s = isSeries ? data.projects.find((x) => x.slug === slug) : undefined;
  const p = slug ? data.people.find((x) => x.slug === (isSeries ? s?.bureau : slug)) : undefined;
  if (slug && !p) throw notFound();
  return { data, p, s };
}
export function bureauHead(page?: Awaited<ReturnType<typeof loadPage>>) {
  const { p, s, data } = page || {};
  const title =
    (s?.name || (p ? p.name + " · Corresponsal desde " + p.city : "Corresponsales")) +
    " | DelDeporte";
  const description = (
    s?.description ||
    p?.bio ||
    "Crónicas, vídeos y coberturas de la red de corresponsales de DelDeporte."
  ).slice(0, 160);
  const url = "https://deldeporte.com" + (s ? project(s) : p ? profile(p) : "/corresponsales");
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
      ...(p?.portrait ? [{ property: "og:image", content: p.portrait }] : []),
      ...(data?.demo ? [{ name: "robots", content: "noindex,nofollow" }] : []),
    ],
    links: [{ rel: "canonical", href: url }],
  };
}
export function BureauPage({ data, p, s }: { data: Directory; p?: Person; s?: Series }) {
  const [filter, set] = useState("Todo");
  const stories = data.stories.filter(
    (x) => (!p || x.bureau === p.slug) && (!s || s.slug === x.series),
  );
  const projects = data.projects.filter((x) => !p || x.bureau === p.slug);
  return (
    <>
      <SiteHeader />
      <main className="bureau mx-auto max-w-[1200px] min-h-[70vh] px-4 py-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-black uppercase text-xl tracking-tight">
            <a href="/corresponsales">Corresponsales</a>
            {p && " / " + (s?.name || p.name)}
          </h1>
          <a className="text-sm font-bold text-primary" href="/mi-redaccion">
            Mi redacción →
          </a>
        </div>
        {data.demo && <Demo />}
        {p ? (
          <Hero p={p} s={s} />
        ) : (
          <div className="grid gap-5">
            {data.people.map((person) => (
              <Hero key={person.slug} p={person} compact />
            ))}
          </div>
        )}
        {!data.people.length && (
          <p>Próximamente podrás conocer a nuestro equipo de corresponsales.</p>
        )}
        {!s && projects.length > 0 && (
          <section className="my-7">
            <h2 className="font-black text-2xl">Proyectos editoriales</h2>
            {projects.map((x) => (
              <a
                href={project(x)}
                key={x.slug}
                className="block border-b py-4 text-lg font-bold hover:text-primary"
              >
                {x.name} <ArrowUpRight size={15} className="inline" aria-hidden="true" />
              </a>
            ))}
          </section>
        )}
        <div className="flex gap-2 flex-wrap mt-8">
          {["Todo", "Artículo", "Vídeo", "Short", "Cobertura"].map((x) => (
            <button
              key={x}
              aria-pressed={filter === x}
              className="border px-4 py-2 text-sm rounded-full font-bold aria-pressed:bg-foreground aria-pressed:text-background"
              onClick={() => set(x)}
            >
              {x}
            </button>
          ))}
        </div>
        <Cards
          stories={stories.filter((x) => filter === "Todo" || x.kind === filter)}
          demo={data.demo}
        />
        {!stories.some((x) => filter === "Todo" || x.kind === filter) && (
          <p className="text-muted-foreground">Aún no hay publicaciones en esta sección.</p>
        )}
        {s && (
          <aside className="my-10 bg-secondary p-6 text-center">
            <p className="text-xs uppercase tracking-widest mb-2">Patrocinio</p>
            {s.sponsor ? (
              s.destination ? (
                <a href={s.destination} rel="sponsored noopener" className="font-bold">
                  {s.sponsor} <ArrowUpRight size={15} className="inline" aria-hidden="true" />
                </a>
              ) : (
                s.sponsor
              )
            ) : (
              <a href="/media-kit">Espacio disponible · Consultar Media Kit →</a>
            )}
          </aside>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
