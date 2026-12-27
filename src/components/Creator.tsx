import { LiveForm, LiveActions } from "./LiveDesk";
import { activeLive } from "@/lib/dispatch-media";
import { useEffect, useState, type ReactNode } from "react";
import {
  Video,
  Clapperboard,
  Camera,
  Newspaper,
  Mic,
  Radio,
  ChevronRight,
  ArrowLeft,
  MapPin,
  Link2,
  ArrowUpRight,
  Inbox,
  ChevronDown,
  FilePenLine,
  Clock3,
  CheckCircle2,
  MessageSquareText,
} from "lucide-react";
import type { Desk } from "@/lib/bureau";
import { social } from "@/lib/dispatch-media";
import {
  formats,
  channels,
  networkKey,
  formatOf,
  stage,
  duplicate,
  matchesChannel,
  tikLive,
  type Entry,
  type Network,
  type Prefill,
} from "@/lib/creator";
import { shortTikTok } from "@/lib/tiktok-link";
import { importDetails, resolveTikTok } from "@/lib/bureau.functions";
import logo from "@/assets/deldeporte-logo-horizontal.png.asset.json";
import { Quick } from "./Quick";
import "./creator.css";
const icons = [Video, Clapperboard, Camera, Newspaper, Mic, Radio];
const filters = [
  ["all", "Todas"],
  ["draft", "Borradores"],
  ["review", "En revisión"],
  ["returned", "Requieren corrección"],
  ["published", "Publicadas"],
];
const labels: Record<string, string> = {
  draft: "Borrador",
  review: "En revisión",
  returned: "Corregir",
  published: "Publicada",
  scheduled: "Programada",
  archived: "Archivada",
};
type Run = (fn: () => Promise<unknown>, message: string) => void;
type Props = {
  d: Desk;
  busy: boolean;
  msg: string;
  run: Run;
  clear: () => void;
  attachments: (story: Entry) => ReactNode;
  detail: (item: Entry, close: () => void) => ReactNode;
};
function Brand({ name }: { name: Network }) {
  return (
    <span className={"network-icon " + name} aria-hidden>
      {name === "TikTok" ? (
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M14 2h3c0 3 2 5 5 5v4a10 10 0 0 1-5-2v7a7 7 0 1 1-8-7v4a3 3 0 1 0 4 3V2z" />
        </svg>
      ) : name === "YouTube" ? (
        <svg viewBox="0 0 24 24">
          <rect x="1" y="5" width="22" height="14" rx="4" fill="white" />
          <path d="M10 9v6l6-3z" fill="#da1520" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17" cy="7" r=".5" />
        </svg>
      )}
    </span>
  );
}
function ImportLink({
  network,
  d,
  open,
}: {
  network: Network;
  d: Desk;
  open: (x: Prefill) => void;
}) {
  const [url, set] = useState(""),
    [pending, wait] = useState(false),
    [error, fail] = useState("");
  const [info, show] = useState<Awaited<ReturnType<typeof importDetails>> | undefined>();
  const person = d.people[0],
    profile = person[networkKey[network]],
    source = social(url);
  const hint =
    network === "Instagram"
      ? "Usa el enlace de un Reel público."
      : network === "TikTok"
        ? "En TikTok, abre tu video y pulsa Compartir → Copiar enlace. Pégalo aquí. También aceptamos enlaces cortos."
        : "Usa el enlace de un video o Short de YouTube.";
  return (
    <section className="studio-import">
      <div className="channel-title">
        <Brand name={network} />
        <b>{network}</b>
        {profile && (
          <a href={profile} target="_blank" rel="noreferrer">
            Abrir perfil <ArrowUpRight size={16} />
          </a>
        )}
      </div>
      <p>{hint}</p>
      {network === "TikTok" && <p>Podrás revisar el video antes de publicarlo en DelDeporte.</p>}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (pending) return;
          if (network === "TikTok") {
            wait(true);
            fail("");
            try {
              const link = shortTikTok(url) ? await resolveTikTok({ data: url }) : url;
              const video = link && social(link);
              if (video && video.name === "TikTok LIVE") {
                set(video.url);
                return fail(
                  "Este enlace lleva a un directo de TikTok. Si buscas una grabación, copia el enlace del video publicado. Si estás transmitiendo, elige En vivo.",
                );
              }
              if (!video || video.name !== "TikTok")
                return fail(
                  "No pudimos abrir el video. Abre la publicación en el navegador y pega la dirección completa que contiene @usuario/video/ y un número.",
                );
              if (!matchesChannel(video.url, network, person.tiktok))
                return fail(
                  "Este video pertenece a otra cuenta. Copia un video del perfil vinculado a tu redacción.",
                );
              if (duplicate(d.stories, video.url))
                return fail("Este video ya está en Mis publicaciones.");
              set(video.url);
              const meta = await importDetails({ data: video.url }).catch(() => null);
              open({
                format: "Short",
                network,
                url: video.url,
                title: meta?.title,
                description: meta?.author ? "Por " + meta.author + " · TikTok" : "",
              });
            } catch {
              fail(
                "No se pudo consultar TikTok. Reintenta o pega la dirección completa del video desde el navegador.",
              );
            } finally {
              wait(false);
            }
            return;
          }
          if (!source || !matchesChannel(url, network, person.tiktok))
            return fail("Comprueba que el enlace corresponde a tu publicación. " + hint);
          if (duplicate(d.stories, url))
            return fail("Este contenido ya está en Mis publicaciones.");
          wait(true);
          try {
            show(network === "Instagram" ? null : await importDetails({ data: source.url }));
          } catch {
            show(null);
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          Enlace de la publicación
          <input
            required
            type="url"
            autoComplete="off"
            placeholder={network === "TikTok" ? "https://vm.tiktok.com/…" : "https://…"}
            disabled={pending}
            value={url}
            onChange={(e) => {
              const value = e.target.value.trim();
              set(
                network === "TikTok"
                  ? (value.match(/https:\/\/(?:[a-z]+\.)?tiktok\.com\/[^\s]+/i)?.[0] ?? value)
                  : value,
              );
              fail("");
              show(undefined);
            }}
          />
        </label>
        {error && (
          <p role="alert">
            {error}{" "}
            {network === "TikTok" && shortTikTok(url) && (
              <a className="underline" href={shortTikTok(url)} target="_blank" rel="noreferrer">
                Abrir enlace en TikTok ↗
              </a>
            )}
          </p>
        )}
        {network === "TikTok" && error && source?.name === "TikTok LIVE" && (
          <button type="button" onClick={() => open({ format: "En vivo" })}>
            {source.url.toLowerCase() === tikLive(person.tiktok).toLowerCase()
              ? "En vivo · TikTok personal"
              : "En vivo · Elegir cuenta"}
          </button>
        )}
        {network === "TikTok" && error && source?.name === "TikTok LIVE" ? null : info ===
          undefined ? (
          <button disabled={pending}>
            {pending
              ? "Abriendo publicación…"
              : network === "TikTok"
                ? "Revisar enlace"
                : "Continuar"}
          </button>
        ) : (
          source && (
            <>
              {info?.thumbnail && (
                <img
                  className="import-thumb"
                  alt="Miniatura original"
                  src={info.thumbnail}
                  referrerPolicy="no-referrer"
                />
              )}
              <strong>{info?.title || "Enlace listo"}</strong>
              <p>{info?.author || "Completa los datos que faltan en el siguiente paso."}</p>
              <button
                type="button"
                onClick={() =>
                  open({
                    format: source.vertical ? "Short" : "Video",
                    url: source.url,
                    network,
                    title: info?.title,
                    description: info?.author ? "Por " + info.author + " · " + network : "",
                  })
                }
              >
                Preparar borrador
              </button>
            </>
          )
        )}
      </form>
    </section>
  );
}
export function Creator({ d, busy, msg, run, detail, clear, attachments }: Props) {
  const [badPicture, markBad] = useState("");
  const p = d.people[0];
  const [filter, filterBy] = useState("all"),
    [form, compose] = useState<Prefill>(),
    [item, edit] = useState<Entry>(),
    [network, select] = useState<Network>();
  const activeItem = item && d.stories.find((row) => row.id === item.id);
  const home = !form && !item && !network;
  const current = item ? formatOf(item) : form?.format;
  const rows = d.stories;
  const counts = (key: string) => rows.filter((s) => stage(s) === key).length;
  const visible = rows.filter((s) => filter === "all" || stage(s) === filter);
  const top = () => window.scrollTo(0, 0);
  function reset() {
    compose(undefined);
    edit(undefined);
    select(undefined);
    top();
  }
  function done() {
    filterBy("all");
    reset();
  }
  function open(x: Prefill) {
    clear();
    select(undefined);
    compose(x);
    top();
  }
  useEffect(() => {
    if (msg) top();
  }, [msg]);
  if (!p) return <p>Falta vincular tu perfil. Pide a tu editor el enlace de invitación.</p>;
  const initials = p.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((x) => x.charAt(0))
    .join("");
  return (
    <main className="creator">
      <header>
        <div className="studio-width">
          <a href="/">
            <img src={logo.url} alt="DelDeporte" />
          </a>
          <span>{d.delegated ? "Gestión editorial" : "Mi redacción"}</span>
          <a href="/corresponsales">
            Corresponsales <ArrowUpRight size={16} />
          </a>
        </div>
      </header>
      <div className="studio-width">
        {msg && (
          <div role="status" className="studio-note">
            {msg}
          </div>
        )}
        <fieldset disabled={busy} aria-busy={busy}>
          {home ? (
            <>
              <div className="profile-band">
                <div className="studio-person">
                  <div className="portrait">
                    {p.portrait && p.portrait !== badPicture ? (
                      <img src={p.portrait} alt={p.name} onError={() => markBad(p.portrait)} />
                    ) : (
                      initials
                    )}
                  </div>
                  <div>
                    <span>{d.delegated ? "Firma seleccionada" : "Qué gusto verte,"}</span>
                    <h1>{p.name}</h1>
                    <p>
                      <MapPin size={14} />
                      {p.city}, {p.country}
                    </p>
                  </div>
                </div>
                <div className="studio-stats">
                  {[
                    "draft",
                    ...(counts("review") ? ["review"] : []),
                    "published",
                    ...(counts("returned") ? ["returned"] : []),
                  ].map((k) => (
                    <button
                      key={k}
                      onClick={() => {
                        filterBy(k);
                        document.getElementById("my-posts")?.scrollIntoView({ behavior: "smooth" });
                      }}
                    >
                      <b>{counts(k)}</b>
                      {k === "returned" ? "Por corregir" : filters.find(([key]) => key === k)?.[1]}
                    </button>
                  ))}
                </div>
              </div>
              {rows
                .filter((x) => x.status === "published" && activeLive(x))
                .map((x) => (
                  <LiveActions
                    key={x.id}
                    item={x}
                    run={run}
                    extend={d.delegated || !!p.live?.enabled}
                  />
                ))}
              <h2>¿Qué quieres compartir hoy?</h2>
              <div className="studio-grid">
                {formats.map((format, i) => {
                  const Icon = icons[i];
                  return (
                    <button key={format} onClick={() => open({ format })}>
                      <span>
                        <Icon size={25} strokeWidth={2} />
                      </span>
                      {format}
                    </button>
                  );
                })}
              </div>
              {d.delegated && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {["Reportaje", "Entrevista escrita"].map((label) => (
                    <button
                      type="button"
                      className="rounded-lg border bg-background p-3 font-semibold text-primary"
                      key={label}
                      onClick={() =>
                        open({
                          format: "Artículo",
                          section: label === "Reportaje" ? "Reportaje" : "Entrevista",
                        })
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
              <h2>
                {d.delegated
                  ? "Importar desde las redes del corresponsal"
                  : "Importar desde mis redes"}
              </h2>
              <div className="networks">
                {channels.map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      clear();
                      select(c);
                      top();
                    }}
                  >
                    <Brand name={c} />
                    <span>
                      {c}
                      <small>{p[networkKey[c]] ? "Perfil registrado" : "Por enlace"}</small>
                    </span>
                    <ChevronRight size={17} />
                  </button>
                ))}
              </div>
              <details className="studio-social">
                <summary>
                  <Link2 size={16} /> Mis perfiles y autorizaciones <ChevronDown size={15} />
                </summary>
                {channels.map((c) => (
                  <div key={c}>
                    {p[networkKey[c]] ? (
                      <a href={p[networkKey[c]]} target="_blank" rel="noreferrer">
                        {p[networkKey[c]]}
                      </a>
                    ) : (
                      c + " · Sin perfil registrado"
                    )}
                    <small>Sin autorización de lectura</small>
                  </div>
                ))}
                <p>
                  Un perfil registrado es un enlace. Una cuenta autorizada permite consultar
                  contenido y, si caduca, requiere renovar el permiso. Por ahora, comparte un enlace
                  de cada publicación. Tu editor puede configurar tus perfiles.
                </p>
              </details>
              <section id="my-posts">
                <h2>{d.delegated ? "Publicaciones de " + p.name : "Mis publicaciones"}</h2>
                <div className="studio-filters">
                  {(d.delegated ? [...filters, ["scheduled", "Programadas"]] : filters)
                    .filter(([k]) => k !== "review" || counts(k) > 0)
                    .map(([key, label]) => (
                      <button aria-pressed={filter === key} key={key} onClick={() => filterBy(key)}>
                        {label}
                      </button>
                    ))}
                </div>
                {!visible.length && (
                  <div className="empty-studio">
                    <Inbox />
                    <strong>
                      {rows.length
                        ? "Sin resultados en este filtro"
                        : "Aquí verás tu primera publicación"}
                    </strong>
                    <span>
                      {rows.length
                        ? "Elige otro estado para ver más."
                        : "Elige un formato arriba para empezar."}
                    </span>
                  </div>
                )}
                {visible.map((s) => {
                  const picture =
                    s.thumb || s.photos?.[0]?.url || (s.status === "published" ? s.image_url : null);
                  const Icon = icons[formats.findIndex((k) => k === formatOf(s))] || Newspaper;
                  const state = stage(s),
                    State =
                      state === "returned"
                        ? MessageSquareText
                        : state === "draft"
                          ? FilePenLine
                          : state === "published"
                            ? CheckCircle2
                            : Clock3;
                  return (
                    <button
                      className="studio-post"
                      key={s.id}
                      onClick={() => {
                        clear();
                        edit(s);
                        top();
                      }}
                    >
                      <span className="post-pic">
                        {picture ? <img src={picture} alt="" /> : <Icon />}
                      </span>
                      <span>
                        <small>
                          {formatOf(s)} ·{" "}
                          {new Date(s.updated_at || s.published_at).toLocaleDateString("es", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </small>
                        <b>{s.title}</b>
                        <span className={"post-state " + state}>
                          <State size={14} />
                          {labels[state] || s.status}
                          {s.status === "scheduled" &&
                            s.scheduled_at &&
                            " · " + new Date(s.scheduled_at).toLocaleString("es")}
                        </span>
                        {s.feedback && <small>Editor · {s.feedback}</small>}
                      </span>
                      <span className="row-action">
                        {s.stream
                          ? "Ver"
                          : (d.delegated && s.status !== "archived") ||
                              s.status === "draft" ||
                              (s.quick && ["published", "review"].includes(s.status))
                            ? "Editar"
                            : "Ver"}
                        <ChevronRight size={17} />
                      </span>
                    </button>
                  );
                })}
                {rows.length === 250 && <small>Últimas 250 entregas</small>}
              </section>
            </>
          ) : (
            <div className="studio-compose bureau-desk">
              <button
                className="studio-back"
                onClick={() => {
                  clear();
                  reset();
                }}
              >
                <ArrowLeft size={18} /> Mi redacción
              </button>
              <h1>
                {network
                  ? d.delegated
                    ? "Importar publicación"
                    : "Importar desde mis redes"
                  : form?.section || current}
              </h1>
              {network ? (
                <ImportLink d={d} network={network} open={open} />
              ) : (
                <>
                  <p className="byline">
                    {p.name} · {p.city}
                    {d.projects.length === 1 ? " · " + d.projects[0].name : ""}
                  </p>
                  {item && (
                    <>
                      <h2>{item.title}</h2>
                      {item.status === "published" && (
                        <a href={"/noticia/" + item.slug}>Ver publicación ↗</a>
                      )}
                      {item.feedback && <p className="studio-note">Editor · {item.feedback}</p>}
                    </>
                  )}
                  {current === "En vivo" ? (
                    item ? (
                      <LiveActions
                        item={activeItem || item}
                        run={run}
                        done={done}
                        extend={d.delegated || !!p.live?.enabled}
                      />
                    ) : (
                      <LiveForm d={d} run={run} done={done} />
                    )
                  ) : item &&
                    (d.delegated
                      ? !["draft", "scheduled", "published", "review"].includes(item.status)
                      : !item.quick || !["draft", "published", "review"].includes(item.status)) ? (
                    detail(activeItem || item, done)
                  ) : (
                    <>
                      <Quick
                        d={d}
                        item={item}
                        initial={form}
                        staff={false}
                        run={run}
                        choose={done}
                      />
                      {!d.delegated &&
                        current === "Artículo" &&
                        (!item || item.status === "draft") && (
                          <details>
                            <summary>Fotografías adicionales</summary>
                            {item ? (
                              attachments(activeItem || item)
                            ) : (
                              <p>Guarda el borrador y ábrelo para adjuntar más fotos.</p>
                            )}
                          </details>
                        )}
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </fieldset>
      </div>
    </main>
  );
}
