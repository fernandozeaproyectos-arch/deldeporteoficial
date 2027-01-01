import { RadarPreview } from "@/components/radar/RadarPreview";
import { PromesaBadge } from "@/components/PromesaBadge";
import { profileText } from "@/lib/correspondent-texts";
import { useLocalStories } from "@/hooks/useLocalStories";
import { lp } from "@/lib/i18n/paths";
import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { countryName, locale, tr } from "@/lib/i18n/core";
import {publicImage} from "@/lib/editorial-seo";
import { PortraitImage } from "./PortraitImage";
import { Editorial, projectCover } from "./Editorial";
import { LiveCard } from "./LiveCard";
import { ArticleCard } from "./ArticleCard";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Globe2, ArrowUpRight, Play } from "lucide-react";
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
        href={lp("/corresponsales")}
      >
        <Globe2 />{tr("Corresponsales ")}<ArrowUpRight />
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
export function useCorrespondent(enabled = true) {
  const { data } = useQuery({ ...bureauQuery, enabled, refetchInterval: false, staleTime: 300_000, refetchOnWindowFocus: false });
  const p = data?.people.find((x) => x.slug === "el-kelbys");
  if (!enabled || !data || !p) return null;
  const stories = data.stories.filter((item) => item.bureau === p.slug && !item.stream);
  // Pieces with a real photograph first; a bare player says little at a glance.
  const covered = (x: Story) => !!x.image_url && hasReadyCover(x) && !isFallbackCover(x.image_url);
  const latest = [...stories.filter(covered), ...stories.filter((x) => !covered(x))].slice(0, 3);
  return { data, p, latest, videos: stories.filter((x) => x.video_url), project: data.projects.find((x) => x.bureau === p.slug) };
}

/** Invitation to the correspondent inside the football pages: a card beside the main story or a wide banner. */
export function BureauTeaser({ look, className = "" }: { look: "side" | "banner"; className?: string }) {
  const found = useCorrespondent();
  const [noCover, setNoCover] = useState(false);
  const local = useLocalStories();
  if (!found) return null;
  const { p, latest, project: s } = found;
  const side = look === "side";
  const topics = (s?.topics || "").split(/[,;]/).map((t) => t.trim()).filter(Boolean).slice(0, 3);
  const news = latest.slice(0, side ? 3 : 2).map(local);
  return (
    <aside
      data-bureau-teaser={look}
      aria-label={tr("Corresponsal: ") + p.name}
      className={`bureau group/teaser relative isolate flex min-w-0 flex-col overflow-hidden rounded-2xl bg-[#0E1217] text-white ${side ? "" : "lg:grid lg:grid-cols-[1fr_1.1fr] lg:items-center"} ${className}`}
    >
      <div className={`relative flex min-w-0 flex-col justify-end overflow-hidden ${side ? "min-h-44 p-5" : "min-h-56 p-5 sm:p-8 lg:min-h-80 lg:self-stretch"}`}>
        {p.cover_url && !noCover && (
          <img src={p.cover_url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setNoCover(true)}
            className="absolute inset-0 -z-10 size-full object-cover transition-transform duration-700 group-hover/teaser:scale-105 motion-reduce:transition-none" />
        )}
        <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0E1217] via-[#0E1217]/75 to-[#098926]/35" />
        <div className="flex items-end gap-3">
          {p.portrait && <PortraitImage src={p.portrait} position={p.portrait_y} alt="" onError={() => undefined} className={`shrink-0 ring-2 ring-[#DE9300] ${side ? "size-16" : "size-20 sm:size-24"}`} />}
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#F0AE33]">{tr("Corresponsal en {0}", [p.city])}</p>
            <h2 className={`font-display leading-none ${side ? "text-4xl" : "text-4xl sm:text-6xl"}`}>{p.name}</h2>
          </div>
        </div>
        {topics.length > 0 && <p className="mt-3 text-sm text-white/85">{topics.map(profileText).join(" · ")}</p>}
      </div>
      <div className={`flex min-w-0 flex-1 flex-col ${side ? "px-5 pb-5" : "px-5 pb-5 sm:px-8 sm:pb-8 lg:py-8 lg:pl-2"}`}>
        <p className="border-b border-white/15 pb-2 text-xs font-bold uppercase tracking-widest text-white/70">{tr("Lo más reciente")}</p>
        <ul className="mb-5 mt-3 grid gap-3">
          {news.map((a) => (
            <li key={a.id} className="min-w-0">
              <a href={lp("/noticia/" + a.slug)} className="group/piece flex min-w-0 items-center gap-3">
                <TeaserCover story={a} wide={!side} />
                <span className="line-clamp-3 min-w-0 text-sm font-bold leading-snug sm:text-[15px]">{a.title}</span>
              </a>
            </li>
          ))}
        </ul>
        <a href={lp(profile(p))} className="mt-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#098926] px-5 text-sm font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DE9300] sm:self-start">{tr("Entrar a su sección ")}<ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
      </div>
    </aside>
  );
}
function TeaserCover({ story: a, wide }: { story: Story; wide: boolean }) {
  const [bad, setBad] = useState(false);
  const photo = !bad && a.image_url && hasReadyCover(a) && !isFallbackCover(a.image_url);
  return (
    <span className={`relative flex aspect-video shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-[#112b42] to-[#176335] ${wide ? "w-32 sm:w-44" : "w-28"}`}>
      {photo && <img src={a.image_url!} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} className="absolute inset-0 size-full object-cover" />}
      {a.video_url && <span className="relative flex size-8 items-center justify-center rounded-full bg-black/60 ring-1 ring-white/70 transition-transform group-hover/piece:scale-110 motion-reduce:transition-none"><Play className="ml-0.5 size-4 fill-white" aria-hidden="true" /></span>}
    </span>
  );
}

/** Our own uploads (/api/public/media/… or a video file), not a TikTok/YouTube/Instagram link. */
const isOwnVideo = (url: string) => url.startsWith("/api/public/media/") || /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url);

/** A video file shown as a picture (its first frame) with a play button: the note opens on click, no black player. */
function VideoThumb({ url, href, title }: { url: string; href: string; title: string }) {
  return (
    <a href={href} aria-label={title} className="group/thumb relative block aspect-video overflow-hidden rounded-md bg-gradient-to-br from-[#112b42] to-[#176335]">
      <video src={url.includes("#") ? url : url + "#t=0.5"} muted playsInline preload="metadata" tabIndex={-1} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full object-cover" />
      <span className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" aria-hidden="true" />
      <span className="absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 ring-2 ring-white/80 backdrop-blur-sm transition-transform group-hover/thumb:scale-110 motion-reduce:transition-none" aria-hidden="true">
        <Play className="ml-1 size-6 fill-white text-white" />
      </span>
    </a>
  );
}

/** ElKelbys at a glance for other sections: profile and three latest pieces, without live polling. */
export function BureauPreview({ enabled }: { enabled: boolean }) {
  const found = useCorrespondent(enabled);
  if (!found) return null;
  const { data, p, latest } = found;
  return (
    <section data-bureau-preview className="bureau mt-10" aria-label={p.name}>
      {data.demo && <Demo />}
      <Hero p={p} s={data.projects.find((x) => x.bureau === p.slug)} compact />
      <Cards home strip stories={latest} demo={data.demo} />
      <a className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#098926] px-5 text-sm font-bold text-white" href={lp(profile(p))}>{tr("Ver todo de {0} ", [p.name])}<ArrowUpRight className="size-4" aria-hidden="true" />
      </a>
    </section>
  );
}
function Demo() {
  return (
    <p className="bg-secondary text-muted-foreground font-bold text-xs px-4 py-2">{tr("DEMOSTRACIÓN LOCAL · Textos e imágenes de ejemplo · Sin publicar")}</p>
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
          {p.city} · {countryName(p.country)}
        </p>
        <h2 className="font-display text-2xl md:text-3xl leading-tight">
          <a href={lp(s ? project(s) : profile(p))}>{s?.name || p.name}</a>
        </h2>
        <p className="text-sm">{s ? s.description : tr("Corresponsal desde ") + p.city}</p>
        {s && (
          <a className="font-bold text-primary text-sm" href={lp(profile(p))}>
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
  const local = useLocalStories();
  return (
    <div className={strip ? "mt-4 flex snap-x gap-4 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:gap-5 lg:grid-cols-3" : "mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"}>
      {stories.map(local).map((a) => (
        <article key={a.id} className={strip ? "w-[78%] min-w-0 shrink-0 snap-start sm:w-auto" : "min-w-0"}>
          <p className="text-xs font-bold text-primary">
            <a href={lp("/corresponsales/" + a.bureau)}>{a.signature}</a> · {tr(a.kind)}{" "}
            {a.topic && " · " + a.topic}
          </p>
          {a.stream && (
            <small>{tr("{0} · {1} Madrid", [a.stream === "En vivo" ? tr("Directo") : a.stream, new Date(a.begins!).toLocaleString(locale(), { timeZone: "Europe/Madrid" })])}</small>
          )}
          {!demo && (!a.video_url || home) ? (
            <ArticleCard
              article={{ ...a, article_type: a.video_url ? "video" : "noticia" } as any}
              coverFallback={a.video_url ? (
                <>
                  {isOwnVideo(a.video_url) ? <VideoThumb url={a.video_url} href={lp("/noticia/" + a.slug)} title={a.title} /> : <VideoEmbed url={a.video_url} dispatch title={a.title} />}
                  <h3 className="mt-3 font-sans font-bold leading-snug tracking-tight text-[17px] break-words">
                    <a className="hover:text-primary" href={lp("/noticia/" + a.slug)}>{a.title}</a>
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
                {a.slug ? <a href={lp("/noticia/" + a.slug)}>{a.title}</a> : a.title}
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
    (s?.name || (p ? p.name + " · Corresponsal desde " + p.city : tr("Corresponsales"))) +
    " | DelDeporte";
  // Google needs the profile to say, in its own snippet, who this person is to DelDeporte.
  const clip = (t: string) => (t.length <= 160 ? t : t.slice(0, 157).replace(/\s+\S*$/, "") + "…");
  const description = clip(
    s?.description ||
      (p
        ? tr("{name}, corresponsal de DelDeporte en {city}.").replace("{name}", p.name).replace("{city}", p.city) + (p.bio ? " " + profileText(p.bio) : "")
        : tr("Crónicas, vídeos y coberturas de la red de corresponsales de DelDeporte.")),
  );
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
  const shareAlt = tr("Santiago Bernabéu y el corresponsal EL KELBYS. Estadio: Zoser, CC BY 4.0; montaje DelDeporte.");
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: pageUrl(url) },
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
      ...(p?{[s?"author":"mainEntity"]:{"@type":"Person","@id":"https://deldeporte.com"+profile(p)+"#persona",url:"https://deldeporte.com"+profile(p),name:p.name,description:p.bio?profileText(p.bio):undefined,image:publicImage(p.portrait),jobTitle:tr("Corresponsal"),worksFor:{"@id":"https://deldeporte.com/#editor"},sameAs:[p.youtube,p.instagram,p.tiktok].filter(Boolean)}}:{})
    }).replace(/</g,"\\u003c")}],
    links: pageLinks(url),
  };
}
export function BureauPage({ data, p, s }: { data: Directory; p?: Person; s?: Series }) {
  const fresh = useQuery({ ...bureauQuery, initialData: data });
  data = fresh.data;
  return (
    <>
      <SiteHeader />
      {(p?.slug === "el-kelbys" || s?.bureau === "el-kelbys") && (
        <div className="mx-auto max-w-[1400px] px-4 pt-4"><PromesaBadge /></div>
      )}
      <Editorial
        data={data}
        p={p}
        s={s}
        cards={(stories) => <Cards stories={stories} demo={data.demo} home={!!p && !s} />}
      />
      <RadarPreview className="mx-auto mb-14 mt-12 max-w-[1400px] px-4" />
      <SiteFooter />
    </>
  );
}
