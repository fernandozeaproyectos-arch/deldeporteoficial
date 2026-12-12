import { activeLive } from "@/lib/dispatch-media";
import { ArticleCard } from "./ArticleCard";
import { useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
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
  refetchInterval: 30000,
  staleTime: 30000,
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
        className="mb-4 flex items-center gap-2 text-2xl font-display uppercase"
        href="/corresponsales"
      >
        <Globe2 />
        Corresponsales <ArrowUpRight />
      </a>
      {data.demo && <Demo />}
      <Live stories={data.stories} />
      <Hero p={p} s={s} compact />
      <Cards
        home
        stories={data.stories
          .filter((item) => item.bureau === p.slug && item.stream !== "Cancelada")
          .slice(0, 3)}
        demo={data.demo}
      />
    </section>
  );
}
function Demo() {
  return (
    <p className="bg-secondary text-muted-foreground font-bold text-xs px-4 py-2">
      DEMOSTRACIÓN LOCAL · Textos e imágenes de ejemplo · Sin publicar
    </p>
  );
}
function Hero({ p, s, compact = false }: { p: Person; s?: Series; compact?: boolean }) {
  return (
    <section className="flex items-start gap-4 border-y py-5">
      {p.portrait ? (
        <img
          className="size-16 rounded-full object-cover md:size-24"
          alt={p.name}
          src={p.portrait}
        />
      ) : (
        <Globe2 className="size-12 text-primary" />
      )}
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-widest font-bold text-primary">
          {p.city} · {p.country}
        </p>
        <h2 className="font-display text-2xl md:text-3xl leading-tight">
          <a href={s ? project(s) : profile(p)}>{s?.name || p.name}</a>
        </h2>
        <p className="text-sm">{s ? s.description : "Corresponsal desde " + p.city}</p>
        {s && (
          <a className="font-bold text-primary text-sm" href={profile(p)}>
            {p.name}
          </a>
        )}
        {!compact && (
          <>
            <p className="text-sm text-muted-foreground">{s?.topics || p.specialties}</p>
            {!s && <p className="mt-2">{p.bio}</p>}
            <div className="flex gap-4 flex-wrap mt-2 text-sm text-primary font-bold">
              {Object.entries({ YouTube: p.youtube, TikTok: p.tiktok, Instagram: p.instagram }).map(
                ([k, v]) =>
                  v && (
                    <a key={k} href={v} target="_blank" rel="noopener noreferrer">
                      {k}
                    </a>
                  ),
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
function Live({ stories }: { stories: Story[] }) {
  const [clock, tick] = useState(0);
  useEffect(() => {
    tick(Date.now());
    const timer = setInterval(() => tick(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);
  return (
    <>
      {stories
        .filter((x) => activeLive(x, clock))
        .map((x) => (
          <a
            key={x.id}
            className="block py-2 text-sm font-bold"
            href={x.slug ? "/noticia/" + x.slug : "#directos"}
          >
            <span className="text-primary">● EN VIVO</span> · {x.signature} · {x.title}
          </a>
        ))}
    </>
  );
}
function Cards({
  stories,
  demo,
  home = false,
}: {
  stories: Story[];
  demo: boolean;
  home?: boolean;
}) {
  return (
    <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {stories.map((a) => (
        <article key={a.id} className="min-w-0">
          <p className="text-xs font-bold text-primary">
            <a href={"/corresponsales/" + a.bureau}>{a.signature}</a> · {a.kind}{" "}
            {a.topic && " · " + a.topic}
          </p>
          {a.stream && (
            <small>
              {a.stream === "En vivo" ? "Directo" : a.stream} ·{" "}
              {new Date(a.begins!).toLocaleString("es-ES", { timeZone: "Europe/Madrid" })} Madrid
            </small>
          )}
          {!demo && (!a.video_url || home) ? (
            <ArticleCard
              article={{ ...a, article_type: a.video_url ? "video" : "noticia" } as any}
            />
          ) : (
            <>
              {a.video_url && !home ? (
                <VideoEmbed url={a.video_url} dispatch title={a.title} />
              ) : a.image_url ? (
                <img
                  src={a.image_url}
                  className="w-full aspect-video rounded object-cover"
                  alt=""
                  loading="lazy"
                />
              ) : null}
              <h3 className="font-display text-xl mt-2">
                {a.slug ? <a href={"/noticia/" + a.slug}>{a.title}</a> : a.title}
              </h3>
              <p className="text-sm text-muted-foreground">{a.excerpt}</p>
            </>
          )}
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
  const fresh = useQuery({ ...query, initialData: data });
  data = fresh.data;
  const [filter, set] = useState("Todo");
  const stories = data.stories
    .filter((x) => x.stream !== "Cancelada")
    .filter((x) => (!p || x.bureau === p.slug) && (!s || s.slug === x.series));
  const today = new Date().toISOString().slice(0, 10);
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
        <Live stories={stories} />
        <p id="directos" className="text-xs text-muted-foreground mb-3">
          {stories.length} publicaciones · {stories.filter((x) => x.video_url).length} audiovisuales
        </p>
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
          {["Todo", "Artículo", "Vídeo", "Short", "Fotografía", "Cobertura", "Directo"].map((x) => (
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
            {s.sponsor &&
            s.commercial &&
            (!s.since || s.since <= today) &&
            (!s.until_day || today <= s.until_day) ? (
              <>
                Cobertura presentada por{" "}
                {s.logo && <img className="inline-block max-h-10 max-w-32" src={s.logo} alt="" />}{" "}
                {s.destination ? (
                  <a href={s.destination} rel="sponsored noopener" className="font-bold">
                    {s.sponsor} <ArrowUpRight size={15} className="inline" aria-hidden="true" />
                  </a>
                ) : (
                  s.sponsor
                )}
              </>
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
