import {publicImage} from "@/lib/editorial-seo";
import { PortraitImage } from "./PortraitImage";
import { Editorial, projectCover } from "./Editorial";
import { LiveCard } from "./LiveCard";
import { ArticleCard } from "./ArticleCard";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Globe2, ArrowUpRight } from "lucide-react";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { VideoEmbed } from "./VideoEmbed";
import { hasReadyCover } from "@/lib/cover-delivery";
import { isFallbackCover } from "@/lib/cover-fallback";
import { directory } from "@/lib/bureau.functions";
import type { Person, Series, Directory, Story } from "@/lib/bureau";
import { notFound } from "@tanstack/react-router";
import "./bureau.css";

const profile = (p: Person) => "/corresponsales/" + p.slug;
const project = (s: Series) => "/proyectos/" + s.slug;
export const bureauQuery = {
  queryKey: ["corresponsales"],
  queryFn: () => directory(),
  refetchInterval: 10000,
  staleTime: 5000,
  retry: false,
};
export function BureauHome() {
  const { data } = useQuery(bureauQuery);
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
      {data.stories
        .filter((x) => x.stream === "En vivo")
        .map((x) => (
          <LiveCard key={x.id} story={x} data={data} />
        ))}
      <Hero p={p} s={s} compact />
      <Cards
        home
        stories={data.stories.filter((item) => item.bureau === p.slug && !item.stream).slice(0, 3)}
        demo={data.demo}
      />
    </section>
  );
}
/** ElKelbys at a glance for other sections: profile and three latest pieces, without live polling. */
export function BureauPreview({ enabled }: { enabled: boolean }) {
  const { data } = useQuery({ ...bureauQuery, enabled, refetchInterval: false, staleTime: 300_000, refetchOnWindowFocus: false });
  const p = data?.people.find((x) => x.slug === "el-kelbys");
  if (!enabled || !data || !p) return null;
  const stories = data.stories.filter((item) => item.bureau === p.slug && !item.stream);
  // Pieces with a real photograph first; a bare player says little at a glance.
  const covered = (x: Story) => !!x.image_url && hasReadyCover(x) && !isFallbackCover(x.image_url);
  const latest = [...stories.filter(covered), ...stories.filter((x) => !covered(x))].slice(0, 3);
  return (
    <section data-bureau-preview className="bureau mt-10" aria-label={p.name}>
      {data.demo && <Demo />}
      <Hero p={p} s={data.projects.find((x) => x.bureau === p.slug)} compact />
      <Cards home strip stories={latest} demo={data.demo} />
      <a className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#098926] px-5 text-sm font-bold text-white" href={profile(p)}>
        Ver todo de {p.name} <ArrowUpRight className="size-4" aria-hidden="true" />
      </a>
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
  const [bad, mark] = useState("");
  return (
    <section className="flex items-start gap-4 border-y py-5">
      {p.portrait && bad !== p.portrait ? (
        <PortraitImage
          position={p.portrait_y}
          className="size-16 md:size-24"
          alt={p.name}
          onError={() => mark(p.portrait)}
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
function Cards({
  stories,
  demo,
  home = false,
  strip = false,
}: {
  stories: Story[];
  demo: boolean;
  home?: boolean;
  /** One sliding row on phones. */
  strip?: boolean;
}) {
  return (
    <div className={strip ? "mt-4 flex snap-x gap-4 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:gap-5 lg:grid-cols-3" : "mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"}>
      {stories.map((a) => (
        <article key={a.id} className={strip ? "w-[78%] min-w-0 shrink-0 snap-start sm:w-auto" : "min-w-0"}>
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
              coverFallback={a.video_url ? (
                <>
                  <VideoEmbed url={a.video_url} dispatch title={a.title} />
                  <h3 className="mt-3 font-sans font-bold leading-snug tracking-tight text-[17px] break-words">
                    <a className="hover:text-primary" href={"/noticia/" + a.slug}>{a.title}</a>
                  </h3>
                </>
              ) : undefined}
            />
          ) : (
            <>
              {a.video_url && !home ? (
                <VideoEmbed url={a.video_url} poster={a.image_url} dispatch title={a.title} />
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
  // Approved share-only artwork: use it only with the exact public source photos.
  // A new portrait or project cover falls back to the current editorial image.
  const madridShare =
    s?.slug === "desde-madrid-con-el-kelbys" &&
    s.bureau === "el-kelbys" &&
    s.visible &&
    p?.slug === "el-kelbys" &&
    p.visible &&
    !data?.demo &&
    publicImage(p.portrait) === "https://deldeporte.com/api/public/bureau-photo/portrait-a6f6474a-3a89-4f3b-86ec-df8e18514060.jpg" &&
    projectCover(s) === "https://upload.wikimedia.org/wikipedia/commons/0/0e/Estadio_Santiago_Bernab%C3%A9u_Madrid.jpg";
  const cover = madridShare
    ? "https://deldeporte.com/red/desde-madrid-con-el-kelbys-og.jpg"
    : publicImage((s ? projectCover(s) : "") || p?.portrait || p?.cover_url);
  const shareAlt = "Santiago Bernabéu y el corresponsal EL KELBYS. Estadio: Zoser, CC BY 4.0; montaje DelDeporte.";
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
      ...(cover ? [
        { property: "og:image", content: cover },
        { name: "twitter:image", content: cover },
      ] : []),
      ...(madridShare && cover ? [
        { property: "og:image:secure_url", content: cover },
        { property: "og:image:type", content: "image/jpeg" },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "675" },
        { property: "og:image:alt", content: shareAlt },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image:alt", content: shareAlt },
      ] : []),
      ...(data?.demo ? [{ name: "robots", content: "noindex,nofollow" }] : []),
    ],
    scripts:[{type:"application/ld+json",children:JSON.stringify({
      "@context":"https://schema.org","@type":s?"CollectionPage":p?"ProfilePage":"CollectionPage",url,name:title,description,
      publisher:{"@id":"https://deldeporte.com/#editor"},
      ...(p?{[s?"author":"mainEntity"]:{"@type":"Person","@id":"https://deldeporte.com"+profile(p)+"#persona",url:"https://deldeporte.com"+profile(p),name:p.name,description:p.bio||undefined,image:publicImage(p.portrait),jobTitle:"Corresponsal",sameAs:[p.youtube,p.instagram,p.tiktok].filter(Boolean)}}:{})
    }).replace(/</g,"\\u003c")}],
    links: [{ rel: "canonical", href: url }],
  };
}
export function BureauPage({ data, p, s }: { data: Directory; p?: Person; s?: Series }) {
  const fresh = useQuery({ ...bureauQuery, initialData: data });
  data = fresh.data;
  return (
    <>
      <SiteHeader />
      <Editorial
        data={data}
        p={p}
        s={s}
        cards={(stories) => <Cards stories={stories} demo={data.demo} home={!!p && !s} />}
      />
      <SiteFooter />
    </>
  );
}
