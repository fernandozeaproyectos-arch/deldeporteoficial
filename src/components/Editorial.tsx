import { profileText } from "@/lib/correspondent-texts";
import { lp } from "@/lib/i18n/paths";
import { countryName, tr } from "@/lib/i18n/core";
import { social } from "@/lib/dispatch-media";
import { TalentBanner } from "./TalentBanner";
import { PortraitImage } from "./PortraitImage";
import { useState, type ReactNode } from "react";
import { ArrowRight, ChevronRight, Globe2, MapPin, Play, Mail } from "lucide-react";
import type { Directory, Person, Series, Story } from "@/lib/bureau";
import { LiveCard } from "./LiveCard";
import "./editorial.css";

const profile = (p: Person) => "/corresponsales/" + p.slug;
const project = (s: Series) => "/proyectos/" + s.slug;
const madrid = (s: Series) => s.slug === "desde-madrid-con-el-kelbys" && s.bureau === "el-kelbys";
const motto = "El fútbol desde donde sucede";
const sports = (p: Person) =>
  p.specialties
    ?.split(/[;,]/)
    .map((x) => profileText(x.trim().replace(/^futbol$/i, "Fútbol")))
    .filter(Boolean)
    .join(" · ") || (p.slug === "el-kelbys" ? tr("Fútbol · Real Madrid") : "");
const clean = (url?: string) =>
  url && !/^https:\/\/(www\.)?(tiktok\.com|instagram\.com|youtube\.com)\//i.test(url) ? url : "";
const stadiumPhoto = "https://upload.wikimedia.org/wikipedia/commons/0/0e/Estadio_Santiago_Bernab%C3%A9u_Madrid.jpg";
const stadiumPreview = "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/Estadio_Santiago_Bernab%C3%A9u_Madrid.jpg/1280px-Estadio_Santiago_Bernab%C3%A9u_Madrid.jpg";
export const projectCover = (s: Series) => clean(s.cover_url) || (madrid(s) ? stadiumPhoto : "");
const countries = new Intl.DisplayNames(["es"], { type: "region", fallback: "none" });
function flag(country: string) {
  const key = country.trim().toLowerCase();
  if (key === "españa") return <span role="img" aria-label={tr("Bandera de España")} className="ed-es" />;
  for (let i = 0; i < 676; i++) {
    const a = 65 + Math.floor(i / 26),
      b = 65 + (i % 26);
    if (countries.of(String.fromCharCode(a, b))?.toLowerCase() === key)
      return <span aria-hidden>{String.fromCodePoint(a + 127397, b + 127397)}</span>;
  }
  return null;
}
function Place({ p }: { p: Person }) {
  return (
    <span className="ed-place">
      {flag(p.country)}
      {p.city}, {countryName(p.country)}
    </span>
  );
}
function Portrait({ p }: { p: Person }) {
  const [failed, mark] = useState("");
  const src = clean(p.portrait);
  return (
    <span className="ed-portrait">
      {src && src !== failed ? (
        <PortraitImage
          className="size-full"
          position={p.portrait_y}
          src={src}
          alt={p.name}
          onError={() => mark(src)}
        />
      ) : (
        <span aria-hidden>
          {p.name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join("")}
        </span>
      )}
    </span>
  );
}
function Photo({ p, s, lazy = false }: { p: Person; s?: Series; lazy?: boolean }) {
  const [failed, mark] = useState<string[]>([]);
  const custom = clean(s?.cover_url) || (!s ? clean(p.cover_url) : "");
  const stadium = !!s && madrid(s);
  const local = stadium ? "bernabeu" : p.slug === "el-kelbys" ? "madrid" : "";
  const base = "/red/" + local;
  const localSrc = local ? base + "-1680.webp" : "";
  const src = [custom, stadium ? stadiumPhoto : "", localSrc].find((url) => url && !failed.includes(url)) || "";
  const srcSet = src === stadiumPhoto
    ? stadiumPreview + " 1280w, " + stadiumPhoto + " 1920w"
    : src === localSrc && localSrc
      ? base + "-760.webp 760w, " + base + "-1680.webp 1680w"
      : undefined;
  return (
    <div className="ed-photo">
      {src ? (
        <img
          src={src}
          srcSet={srcSet}
          sizes={lazy ? "(max-width: 760px) 100vw, 580px" : "(max-width: 760px) 100vw, 1180px"}
          alt={src === custom ? "" : src === stadiumPhoto || local === "bernabeu" ? tr("Vista panorámica del estadio Santiago Bernabéu") : tr("Panorámica de Madrid")}
          loading={lazy ? "lazy" : "eager"}
          referrerPolicy="no-referrer"
          onError={() => mark((previous) => [...previous, src])}
        />
      ) : (
        <>
          <Globe2 aria-hidden />
          <b>{p.city}</b>
        </>
      )}
    </div>
  );
}
function Socials({ p }: { p: Person }) {
  const marks = {
    TikTok: (
      <path d="M13.1 2h3.5a5.4 5.4 0 0 0 5.3 5.3v3.6a9 9 0 0 1-5.3-1.7v7.1a6.7 6.7 0 1 1-7.8-6.6v3.7a3.1 3.1 0 1 0 4.3 2.9Z" />
    ),
    YouTube: (
      <path
        fillRule="evenodd"
        d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6Z"
      />
    ),
    Instagram: (
      <>
        <g stroke="currentColor" strokeWidth="2.2" fill="none">
          <rect x="2" y="2" width="20" height="20" rx="6" />
          <circle cx="12" cy="12" r="4.7" />
        </g>
        <circle cx="18" cy="6" r="1.35" />
      </>
    ),
  };
  return (
    <div className="ed-social">
      {(["TikTok", "YouTube", "Instagram"] as const).map((n, i) => {
        const url = [p.tiktok, p.youtube, p.instagram][i];
        return (
          url && (
            <a
              key={n}
              href={url}
              title={n}
              aria-label={n + " de " + p.name}
              rel="noopener noreferrer"
              target="_blank"
            >
              <svg aria-hidden width="21" height="21" viewBox="0 0 24 24" fill="currentColor">
                {marks[n]}
              </svg>
            </a>
          )
        );
      })}
    </div>
  );
}
function Bio({ text }: { text: string }) {
  const [full, toggle] = useState(false);
  const summary =
    text.slice(0, 230).match(/^.{80,}[.?!](?=\s)/s)?.[0] ||
    text.slice(0, 225).replace(/\s+\S*$/, "") + "…";
  return text ? (
    <p className="ed-bio">
      {full || text.length <= 230 ? text : summary}{" "}
      {text.length > 230 && (
        <button aria-expanded={full} onClick={() => toggle(!full)}>
          {full ? tr("Leer menos") : tr("Leer más")}
        </button>
      )}
    </p>
  ) : null;
}
function Sponsor({ s }: { s: Series }) {
  const today = new Date().toISOString().slice(0, 10);
  if (
    !s.commercial ||
    !s.sponsor ||
    (s.since && s.since > today) ||
    (s.until_day && s.until_day < today)
  )
    return null;
  return (
    <aside className="ed-sponsor">{tr("Cobertura presentada por ")}{s.logo && <img src={s.logo} alt="" onError={(e) => (e.currentTarget.hidden = true)} />}{" "}
      {s.destination ? (
        <a href={s.destination} rel="sponsored noopener">
          {s.sponsor}
        </a>
      ) : (
        <strong>{s.sponsor}</strong>
      )}
    </aside>
  );
}
function isVertical(x: Story) {
  return x.topic === "Short" || !!(x.video_url && social(x.video_url)?.vertical);
}

function format(x: Story) {
  if (isVertical(x) && x.topic !== "Entrevista") return tr("Short");
  return ["Short", "Entrevista"].includes(x.topic || "") ? x.topic : x.kind;
}
export function Editorial({
  data,
  p,
  s,
  cards,
}: {
  data: Directory;
  p?: Person;
  s?: Series;
  cards: (a: Story[]) => ReactNode;
}) {
  const [filter, set] = useState("");
  const posts = data.stories.filter(
    (x) => (!p || x.bureau === p.slug) && (!s || x.series === s.slug),
  );
  const regular = posts.filter((x) => !x.stream);
  const projects = data.projects.filter((x) => !p || x.bureau === p.slug);
  const live = posts.filter((x) => x.stream === "En vivo");
  const owner = (v: Series) => data.people.find((x) => x.slug === v.bureau);
  const activeFilter = regular.some((x) => format(x) === filter) ? filter : "";
  const shown = regular.filter((x) => !activeFilter || format(x) === activeFilter);
  const wide = shown.filter((x) => !isVertical(x));
  const vertical = shown.filter(isVertical);
  const topics = s?.topics
    ?.split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  const multiple = data.people.length > 1;
  const cityCredit =
    !s && (p ? [p] : data.people).some((a) => a.slug === "el-kelbys" && !clean(a.cover_url));
  const stadiumCredit = (s ? [s] : projects).some(madrid);
  const liveData = {
    ...data,
    people: data.people.map((a) => ({ ...a, portrait: clean(a.portrait) })),
  };
  return (
    <main
      className="ed-red"
      onErrorCapture={(e) => {
        if (e.target instanceof HTMLImageElement && e.target.closest(".ed-live footer"))
          e.target.hidden = true;
      }}
    >
      {data.demo && <strong>{tr("Vista previa privada · Simulación de directo")}</strong>}
      <div className="ed-kicker">
        <Globe2 size={17} />
        {p ? (
          <>
            <a href={lp("/corresponsales")}>{tr("Corresponsales")}</a>
            <ChevronRight size={14} />
            {s ? <a href={lp(profile(p))}>{p.name}</a> : countryName(p.country)}
          </>
        ) : (
          tr("DelDeporte · Internacional")
        )}
      </div>
      {!p && (
        <header className="ed-intro">
          <h1>{tr("Nuestra red de corresponsales")}</h1>
          <p>{tr("El deporte desde el lugar donde sucede")}</p>
        </header>
      )}
      {live.map((x) => (
        <div className="ed-live" key={x.id}>
          <LiveCard story={x} data={liveData} />
        </div>
      ))}
      {!p ? (
        <div className={multiple ? "ed-many" : "ed-one"}>
          {data.people.map((a) => (
            <article className="ed-person" key={a.slug}>
              <a href={lp(profile(a))} className="ed-frame" aria-label={tr("Perfil de ") + a.name}>
                <Photo p={a} lazy={multiple} />
                <Portrait p={a} />
              </a>
              <div className="ed-details">
                <Place p={a} />
                <h2>
                  <a href={lp(profile(a))}>{a.name}</a>
                </h2>
                <b>{sports(a)}</b>
                {!multiple && a.bio && (
                  <p>{profileText(a.bio).match(/^.*?[.!?](?:\s|$)/s)?.[0] || profileText(a.bio).slice(0, 185)}</p>
                )}
                <a className="ed-arrow" href={lp(profile(a))}>{tr("Ver perfil ")}<ArrowRight size={18} />
                </a>
              </div>
            </article>
          ))}
        </div>
      ) : s ? (
        <article className="ed-project">
          <header className="ed-project-hero">
            <Photo p={p} s={s} />
            <div className="ed-project-hero-copy">
              <span className="ed-label">{tr("Proyecto editorial · {0}, {1}", [p.city, countryName(p.country)])}</span>
              <h1>{s.name}</h1>
              {madrid(s) && <p>{motto}</p>}
              {!!regular.length && (
                <a className="ed-project-watch" href="#coberturas">
                  <Play size={17} aria-hidden="true" />{tr(" Ver coberturas ")}<ArrowRight size={17} aria-hidden="true" />
                </a>
              )}
            </div>
          </header>
          <div className="ed-project-byline">
            <a className="ed-author" href={lp(profile(p))}>
              <Portrait p={p} />
              <div>
                <strong>{p.name}</strong>
                <span className="ed-author-role">{tr("Ver perfil de corresponsal")}</span>
              </div>
              <ChevronRight size={18} aria-hidden="true" />
            </a>
            <Socials p={p} />
          </div>
          {s.description && <Bio text={s.description} />}
          <Sponsor s={s} />
          <div className="ed-project-commercial">
            <a href={"mailto:contacto@deldeporte.com?subject=" + encodeURIComponent("Patrocinio: " + s.name)}>
              <Mail size={17} aria-hidden="true" />{tr(" Patrocina este proyecto ")}<ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
          {topics?.length ? (
            <section className="ed-project-topics">
              <h2 className="ed-title">{tr("Temas de cobertura")}</h2>
              <p className="ed-topics">
                {topics.map((x) => <span key={x}>{profileText(x)}</span>)}
              </p>
            </section>
          ) : null}
        </article>
      ) : (
        <article className="ed-profile">
          <div className="ed-profile-identity">
            <div className="ed-id">
              <Portrait p={p} />
              <div>
                <span className="ed-label">{tr("Corresponsal de DelDeporte")}</span>
                <h1>{p.name}</h1>
                <div className="ed-meta">
                  <Place p={p} />
                  <b>{sports(p)}</b>
                </div>
              </div>
            </div>
            {p.bio && <Bio text={profileText(p.bio)} />}
            <Socials p={p} />
          </div>
          <div className="ed-profile-location"><Photo p={p} /></div>
        </article>
      )}
      {!s && projects.length > 0 && (
        <section>
          <h2 className="ed-title">{tr("Proyectos editoriales")}</h2>
          {projects.map((v) => {
            const a = owner(v);
            return (
              a && (
                <article key={v.slug}>
                  <a className="ed-feature" href={lp(project(v))}>
                    <Photo s={v} p={a} lazy />
                    <div>
                      <span>
                        <MapPin size={14} />
                        {a.city}, {countryName(a.country)}
                      </span>
                      <h3>{v.name}</h3>
                      <p>{madrid(v) ? motto : v.description || a.name}</p>
                    </div>
                    <ArrowRight size={28} />
                  </a>
                  <Sponsor s={v} />
                </article>
              )
            );
          })}
        </section>
      )}
      {!!regular.length && (
        <section id={s ? "coberturas" : undefined} className={s ? "ed-project-feed" : p ? "ed-profile-feed" : undefined}>
          <h2 className="ed-title">{s ? tr("Últimas coberturas") : tr("Últimas publicaciones")}</h2>
          <div className="ed-tabs">
            {["", tr("Artículo"), tr("Vídeo"), tr("Short"), tr("Entrevista"), tr("Fotografía"), tr("Cobertura")]
              .filter((t) => !t || regular.some((x) => format(x) === t))
              .map((t) => (
                <button key={t} aria-pressed={activeFilter === t} onClick={() => set(t)}>
                  {t || tr("Todo")} · {!t?regular.length:regular.filter(x=>format(x)===t).length}
                </button>
              ))}
          </div>
          {!!wide.length && (
            <div className="ed-standard">
              {!!vertical.length && <h3 className="ed-format">{wide.every(x => x.video_url) ? tr("Videos") : tr("Más publicaciones")}</h3>}
              {cards(wide)}
            </div>
          )}
          {!!vertical.length && (
            <div className="ed-vertical">
              <h3 className="ed-format">{tr("Shorts y videos verticales")}</h3>
              {cards(vertical)}
            </div>
          )}
        </section>
      )}
      {!p && <TalentBanner origin="corresponsales" />}
      {(cityCredit || stadiumCredit) && (
        <div className="ed-credit">{tr("Fotografía{0} · ", [cityCredit && stadiumCredit ? "s" : ""])}{cityCredit && (
            <>
              <a href="https://commons.wikimedia.org/wiki/File:Madrid_-_Sky_Bar_360º_(Hotel_Riu_Plaza_España),_vistas_19.jpg">{tr("Madrid, Zarateman")}</a>{tr(" (CC0) ")}</>
          )}
          {cityCredit && stadiumCredit && " · "}
          {stadiumCredit && (
            <>{tr("Portadas del Bernabéu: ")}<a href="https://commons.wikimedia.org/wiki/File:Estadio_Santiago_Bernab%C3%A9u_Madrid.jpg">{tr("Zoser")}</a>{" "}
              (<a href="https://creativecommons.org/licenses/by/4.0/">{tr("CC BY 4.0")}</a>{tr(", encuadre adaptado); alternativa: ")}<a href="https://commons.wikimedia.org/wiki/File:Estadio_Santiago_Bernabeu_(53988637843).jpg">{tr("Daniel")}</a>{" "}
              (<a href="https://creativecommons.org/licenses/by/2.0/">{tr("CC BY 2.0")}</a>{tr(", encuadre adaptado)")}</>
          )}
        </div>
      )}
    </main>
  );
}
