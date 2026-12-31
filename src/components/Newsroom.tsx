import { Users, Mail, Newspaper, Briefcase, BarChart3, Settings, Pencil, ShieldCheck, UserPlus, UserRound, Eye } from "lucide-react";
import { MIN_WORDS, WRITING_GUIDE, textLevel, wordCount } from "@/lib/writing-guide";
import { BureauPhoto } from "./BureauPhoto";
import { LivePermissions } from "./LiveDesk";
import { Creator } from "./Creator";
import { formatOf } from "@/lib/creator";
import { asCollaboratorPreview, previewRun } from "@/lib/collaborator-preview";
import { Quick, StreamControl, VideoLimits } from "./Quick";
import { useState, useEffect, type FormEvent } from "react";
import { desk, act, recoverThumbnails } from "@/lib/bureau.functions";
import { uploadPrivatePhoto, removePrivatePhoto } from "@/lib/photos.functions";
import type { Desk, Person, Series } from "@/lib/bureau";
import { VideoEmbed } from "./VideoEmbed";
import "./bureau.css";

type Item = Desk["stories"][number];
type Run = (fn: () => Promise<unknown>, message: string) => void;
function fields(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
}
type AdminSection = import("@/lib/admin-navigation").DeskSection;
const adminSections: { id: AdminSection; label: string; icon: typeof Users }[] = [
  { id: "people", label: "Colaboradores", icon: Users },
  { id: "invites", label: "Invitaciones", icon: Mail },
  { id: "publications", label: "Publicaciones", icon: Newspaper },
  { id: "projects", label: "Proyectos", icon: Briefcase },
  { id: "stats", label: "Estadísticas", icon: BarChart3 },
  { id: "tools", label: "Herramientas", icon: Settings },
];
function Manage({ d, run, manage, section, setSection }: {
  d: Desk; run: Run; manage: (slug: string) => void;
  section: AdminSection; setSection: (section: AdminSection) => void;
}) {
  const [person, setPerson] = useState<string | null>(null);
  const [mode, setMode] = useState<"profile" | "access">("profile");
  const [search, setSearch] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [invitePerson, setInvitePerson] = useState("");
  const [copied, setCopied] = useState("");
  function openProfile(slug: string, kind: "profile" | "access" = "profile") {
    setPerson(slug); setMode(kind); setNewSlug(""); setSlugEdited(false);
    setSection("people");
  }
  function openInvite(slug: string) {
    setInvitePerson(slug); setSection("invites");
  }
  useEffect(() => {
    if (person !== null && section === "people") {
      document.getElementById("collaborator-form")?.scrollIntoView({ block: "start", behavior: "auto" });
    }
  }, [person, mode, section]);
  const matching = d.people.filter(p =>
    [p.name, p.city, p.country, p.specialties, p.slug].join(" ").toLocaleLowerCase("es")
      .includes(search.trim().toLocaleLowerCase("es")),
  );
  const [series, setSeries] = useState(d.projects[0]?.slug || "");
  const who = d.people.find((p) => p.slug === person),
    show = d.projects.find((p) => p.slug === series);
  return (
    <>
      <section hidden={section !== "people"} aria-label="Colaboradores">
        <div className="bureau-admin-heading">
          <div><h2>Colaboradores <span className="text-muted-foreground">({d.people.length})</span></h2>
            <p>Perfiles, accesos y redacciones de tu equipo.</p></div>
          <button type="button" onClick={() => openProfile("")}><UserPlus size={17} /> Nuevo colaborador</button>
        </div>
        <label className="bureau-admin-search">Buscar colaborador
          <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Nombre, ciudad o país" />
        </label>
        <div className="bureau-admin-grid">
          {matching.map(p => (
            <article className="bureau-admin-person" key={p.slug}>
              <div className="flex items-center gap-3 min-w-0">
                {p.visible && p.portrait ? <img src={p.portrait} alt="" className="h-12 w-12 rounded-full object-cover shrink-0" loading="lazy" />
                  : <span className="h-12 w-12 rounded-full bg-secondary grid place-items-center shrink-0"><UserRound size={23}/></span>}
                <div className="min-w-0">
                  <h3 className="font-bold text-base">{p.name}</h3>
                  <p className="text-sm text-muted-foreground">{p.city} · {p.country}</p>
                  <div className="flex flex-wrap gap-1.5 mt-1 text-xs">
                    <span className="rounded bg-secondary px-2 py-0.5">{p.visible ? "Público" : "Oculto"}</span>
                    <span className="rounded bg-secondary px-2 py-0.5">{p.linked ? "Cuenta vinculada" : "Sin cuenta"}</span>
                  </div>
                </div>
              </div>
              <div className="bureau-admin-actions">
                <button type="button" onClick={() => openProfile(p.slug)}><Pencil size={15}/> Editar perfil</button>
                <button type="button" onClick={() => manage(p.slug)}><Newspaper size={15}/> Publicaciones</button>
                {p.linked
                  ? <button type="button" onClick={() => openProfile(p.slug, "access")}><ShieldCheck size={15}/> Permisos</button>
                  : <button type="button" onClick={() => openInvite(p.slug)}><Mail size={15}/> Invitar</button>}
                <a href={"/mis-estadisticas?firma=" + encodeURIComponent(p.slug)}><BarChart3 size={15}/> Estadísticas</a>
                <a className="col-span-full" href={"/mi-redaccion?vista=colaborador&firma=" + encodeURIComponent(p.slug)}><Eye size={15}/> Ver como colaborador</a>
              </div>
            </article>
          ))}
        </div>
        {!matching.length && <p className="rounded-lg border p-4 text-sm text-muted-foreground">{d.people.length ? "No hay colaboradores que coincidan con la búsqueda." : "Aún no hay colaboradores. Crea el primero."}</p>}
        {person !== null && (
          <section id="collaborator-form" className="bureau-admin-editor">
            <div className="bureau-admin-heading">
              <h2>{mode === "access" ? "Permisos de " + who?.name : who ? "Editar perfil · " + who.name : "Nuevo colaborador"}</h2>
              <button type="button" className="bureau-admin-secondary" onClick={() => setPerson(null)}>Cerrar</button>
            </div>
            {mode === "profile" && (
        <form
          key={person}
          onSubmit={(e) => {
            const { portraitFile, coverFile, portrait_y, ...v } = fields(e);
            run(async () => {
              if (!who && d.people.some(p => p.slug === v.slug)) throw Error("Ese identificador ya existe. Elige uno diferente.");
              await act({
                data: {
                  op: "profile",
                  mode: who ? "update" : "create",
                  portraitFile,
                  coverFile,
                  value: {
                    ...v,
                    portrait_y: portrait_y ? Number(portrait_y) : null,
                    visible: !!v.visible,
                  } as Person,
                },
              });
              setPerson(null);
            }, "Perfil guardado");
          }}
        >
          <label>Firma pública
            <input name="name" required defaultValue={who?.name} onChange={!who && !slugEdited ? e => setNewSlug(e.target.value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80)) : undefined} />
          </label>
          <label>
            Identificador web
            <input
              required
              pattern="[a-z0-9][a-z0-9-]{1,79}"
              name="slug"
              readOnly={!!who}
              value={who?.slug ?? (person || newSlug)}
              onChange={e => { setSlugEdited(true); setNewSlug(e.target.value); }}
              placeholder="nombre-del-colaborador"
            />
            <small className="text-muted-foreground">Identificador de la dirección pública; se genera al escribir la firma.</small>
          </label>
          {(["city", "country", "youtube", "instagram", "tiktok"] as const).map((k, i) => (
            <label key={k}>
              {["Ciudad", "País", "YouTube", "Instagram", "TikTok"][i]}
              <input type={i > 1 ? "url" : "text"} name={k} required={i < 2} defaultValue={who?.[k]} />
            </label>
          ))}
          <BureauPhoto
            key={"portrait" + who?.portrait}
            name="portrait"
            title="Retrato profesional"
            initial={who?.portrait}
            initialPosition={who?.portrait_y}
          />
          <BureauPhoto
            key={"cover" + who?.cover_url}
            name="cover_url"
            title="Portada del corresponsal"
            initial={who?.cover_url}
          />
          <label>
            Especialidades deportivas
            <input name="specialties" defaultValue={who?.specialties} />
          </label>
          <label>
            Biografía
            <textarea name="bio" defaultValue={who?.bio} />
          </label>
          <label>
            <input type="checkbox" name="visible" defaultChecked={who?.visible} /> Mostrar perfil
            público
          </label>
          <button data-save>Guardar perfil</button>
        </form>
            )}
        {mode === "access" && who?.linked && <LivePermissions key={who.slug} p={who} run={run} />}
        {mode === "access" && who?.linked && (
          <div className="flex flex-wrap gap-3">
            {[false, true].map((enabled) => (
              <button
                key={String(enabled)}
                type="button"
                onClick={() => {
                  if (!enabled && !confirm("¿Suspender el acceso de " + who.name + "? Su perfil y sus publicaciones se conservan.")) return;
                  run(() => act({ data: { op: "access", handle: who.slug, enabled } }), enabled ? "Acceso habilitado" : "Acceso suspendido");
                }}
              >
                {enabled ? "Reactivar acceso" : "Suspender acceso"}
              </button>
            ))}
          </div>
        )}
          </section>
        )}
      </section>
      <section hidden={section !== "projects"} aria-label="Proyectos">
        <div className="bureau-admin-heading"><h2>Proyectos y patrocinio</h2><button type="button" onClick={() => setSeries("")}>+ Nuevo proyecto</button></div>
        <select
          aria-label="Seleccionar proyecto"
          value={series}
          onChange={(e) => setSeries(e.target.value)}
        >
          <option value="">+ Crear proyecto</option>
          {d.projects.map((s) => (
            <option key={s.slug} value={s.slug}>
              {s.name}
            </option>
          ))}
        </select>
        <form
          key={series}
          onSubmit={(e) => {
            const { coverFile, ...v } = fields(e);
            run(async () => {
              await act({
                data: {
                  op: "series",
                  mode: show ? "update" : "create",
                  coverFile,
                  value: {
                    ...v,
                    commercial: !!v.commercial,
                    since: v.since || null,
                    until_day: v.until_day || null,
                    visible: !!v.visible,
                  } as Series,
                },
              });
              setSeries(v.slug);
            }, "Proyecto guardado");
          }}
        >
          <label>
            Identificador web
            <input
              name="slug"
              pattern="[a-z0-9][a-z0-9-]{1,79}"
              readOnly={!!show}
              required
              defaultValue={series}
            />
          </label>
          <label>
            Corresponsal
            <select name="bureau" required defaultValue={show?.bureau}>
              {d.people.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Título
            <input name="name" required defaultValue={show?.name} />
          </label>
          <label>
            Descripción
            <textarea name="description" defaultValue={show?.description} />
          </label>
          <label>
            Coberturas separadas por comas
            <textarea name="topics" defaultValue={show?.topics} />
          </label>
          <BureauPhoto
            key={"project" + show?.cover_url}
            name="cover_url"
            title="Portada del proyecto"
            initial={show?.cover_url}
          />
          <label>
            Logotipo del patrocinador
            <input type="url" name="logo" defaultValue={show?.logo} />
          </label>
          <label>
            Desde
            <input type="date" name="since" defaultValue={show?.since || ""} />
          </label>
          <label>
            Hasta
            <input type="date" name="until_day" defaultValue={show?.until_day || ""} />
          </label>
          <label>
            <input type="checkbox" name="commercial" defaultChecked={show?.commercial} /> Patrocinio
            activo
          </label>
          <label>
            Patrocinador
            <input name="sponsor" defaultValue={show?.sponsor} />
          </label>
          <label>
            Enlace comercial
            <input type="url" name="destination" defaultValue={show?.destination} />
          </label>
          <label>
            <input type="checkbox" name="visible" defaultChecked={show?.visible} /> Mostrar en el
            perfil público
          </label>
          <button data-save>Guardar proyecto</button>
        </form>
      </section>
      <section hidden={section !== "invites"} aria-label="Invitaciones">
        <div className="bureau-admin-heading"><h2>Invitaciones ({d.invites.length})</h2></div>
        <p>
          Genera un enlace y compártelo en privado. Solo funciona con el correo confirmado indicado,
          durante siete días.
        </p>
        <form
          onSubmit={(e) => {
            const v = fields(e);
            run(
              () => act({ data: { op: "invite", bureau: v.bureau, email: v.email } }),
              "Enlace creado. Copia y comparte en privado.",
            );
          }}
        >
          <label>Colaborador<select required name="bureau" aria-label="Perfil sin cuenta" value={invitePerson} onChange={e => setInvitePerson(e.target.value)}>
            <option value="">Selecciona un colaborador sin cuenta</option>
            {d.people
              .filter((p) => !p.linked)
              .map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name}
                </option>
              ))}
          </select></label>
          <label>Correo electrónico<input name="email" type="email" placeholder="Correo de la invitación" required /></label>
          <button disabled={!invitePerson || !d.people.some(p => p.slug === invitePerson && !p.linked)}>Crear enlace de invitación</button>
        </form>
        {d.invites.map((i) => (
          <div key={i.id} className="mt-4">
            <b>{i.email}</b> · {i.bureau} · vence {new Date(i.expires).toLocaleDateString("es")}
            <input
              id={"invite-" + i.id}
              aria-label="Enlace privado"
              readOnly
              onFocus={(e) => e.target.select()}
              value={location.origin + "/mi-redaccion#" + i.id}
            />
            <button type="button" onClick={async () => {
              try { await navigator.clipboard.writeText(location.origin + "/mi-redaccion#" + i.id); setCopied(i.id); }
              catch { setCopied(""); const input = document.getElementById("invite-" + i.id) as HTMLInputElement | null; input?.focus(); input?.select(); }
            }}>{copied === i.id ? "Enlace copiado" : "Copiar enlace"}</button>{" "}
            <button
              type="button"
              onClick={() =>
                run(() => act({ data: { op: "cancel", ticket: i.id } }), "Invitación anulada")
              }
            >
              Anular
            </button>
          </div>
        ))}
      </section>
      <section hidden={section !== "stats"} aria-label="Estadísticas">
        <div className="bureau-admin-heading"><h2>Estadísticas por colaborador</h2></div>
        <div className="bureau-admin-grid">{d.people.map(p => <article className="bureau-admin-person" key={p.slug}><h3 className="font-bold">{p.name}</h3><p className="text-sm text-muted-foreground">{p.city} · {p.country}</p><a className="mt-3 inline-flex items-center gap-2" href={"/mis-estadisticas?firma=" + encodeURIComponent(p.slug)}><BarChart3 size={17}/> Ver estadísticas</a></article>)}</div>
        {!d.people.length && <p>Aún no hay colaboradores.</p>}
      </section>
    </>
  );
}
function Editor({
  item,
  d,
  run,
  choose,
}: {
  item?: Item;
  d: Desk;
  run: Run;
  choose: (s: string) => void;
}) {
  const [video, setVideo] = useState(item?.video_url || "");
  const [words, setWords] = useState(() => wordCount(item?.content));
  function save(e: FormEvent<HTMLFormElement>) {
    const v = fields(e),
      send = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "send";
    run(
      async () => {
        const id = await act({
          data: {
            op: "write",
            item: item?.id || null,
            headline: v.title,
            body: v.content,
            summary: v.excerpt,
            format_name: v.kind as ItemKind,
            project: v.project || null,
            video: video.trim() || null,
            section: v.category as Category,
            send,
          },
        });
        choose(id);
      },
      send ? "Enviado a revisión" : "Borrador guardado",
    );
  }
  return (
    <>
      <form onSubmit={save}>
        <label>
          Titular
          <input name="title" required minLength={3} maxLength={220} defaultValue={item?.title} />
        </label>
        <div className="grid sm:grid-cols-3 gap-3">
          <label>
            Proyecto
            <select name="project" defaultValue={item?.series || ""}>
              <option value="">Sin proyecto</option>
              {d.projects.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Formato
            <select name="kind" defaultValue={item?.kind}>
              {["Artículo", "Vídeo", "Short", "Cobertura"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Sección
            <select name="category" defaultValue={item?.category}>
              {["futbol", "formula-1", "nba", "tenis", "nfl", "motogp", "historias"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Entradilla
          <textarea name="excerpt" maxLength={500} defaultValue={item?.excerpt || ""} />
        </label>
        <label>
          Texto
          <textarea
            name="content"
            required
            rows={10}
            maxLength={100000}
            defaultValue={item?.content}
            onChange={(e) => setWords(wordCount(e.target.value))}
          />
        </label>
        <TextMeter words={words} />
        <label>
          Enlace de YouTube o Shorts
          <input type="url" value={video} onChange={(e) => setVideo(e.target.value)} />
        </label>
        {video && <VideoEmbed url={video} />}
        <div className="flex gap-3 flex-wrap">
          <button value="save">Guardar borrador</button>
          {item && <button value="send">Enviar a revisión</button>}
        </div>
      </form>
      <Attachments item={item} run={run} />
    </>
  );
}
/** Aviso de texto corto y guía rápida: las notas con texto propio son las que Google posiciona. */
function TextMeter({ words }: { words: number }) {
  const level = textLevel(words);
  const pct = Math.min(100, Math.round((words / MIN_WORDS) * 100));
  const color = level === "bien" ? "#098926" : level === "casi" ? "#DE9300" : "#c2410c";
  const msg =
    level === "bien"
      ? "¡Bien! Tu nota tiene texto suficiente para que Google la posicione."
      : level === "vacio"
        ? `Escribe al menos ${MIN_WORDS} palabras: así tu nota puede aparecer en Google.`
        : `Tu texto es corto (${words} de ${MIN_WORDS} palabras). Las notas cortas casi no salen en Google: suma lo que solo tú viste.`;
  return (
    <div className="rounded-lg border p-3 text-sm" style={{ borderColor: color }} aria-live="polite">
      <div className="flex items-center justify-between gap-2 font-semibold" style={{ color }}>
        <span>{msg}</span>
        <span className="shrink-0 tabular-nums">{words} / {MIN_WORDS}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full transition-all" style={{ width: pct + "%", background: color }} />
      </div>
      {level !== "bien" && (
        <details className="mt-2" open={level === "vacio"}>
          <summary className="cursor-pointer font-semibold">Guía rápida: qué contar</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
            {WRITING_GUIDE.map((g) => (
              <li key={g.title}><strong className="text-foreground">{g.title}:</strong> {g.tip}</li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}

function Attachments({ item, run }: { item?: Item; run: Run }) {
  return (
    <>
      {item ? (
        <label>
          Fotografías privadas · JPEG hasta 5 MiB
          <input
            type="file"
            accept="image/jpeg"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              run(async () => {
                if (file.size > 5242880) throw Error("El archivo supera 5 MiB");
                const base64 = await new Promise<string>((resolve, reject) => {
                  const r = new FileReader();
                  r.onload = () => resolve(String(r.result).split(",")[1]);
                  r.onerror = reject;
                  r.readAsDataURL(file);
                });
                await uploadPrivatePhoto({ data: { articleId: item.id, base64 } });
              }, "Fotografía guardada");
            }}
          />
        </label>
      ) : (
        <p>Guarda el borrador para adjuntar fotografías y enviarlo a revisión.</p>
      )}
      {item?.photos.map((p) => (
        <div key={p.id}>
          <img className="max-h-44" src={p.url} alt="Foto privada" />
          <button onClick={() => run(() => removePrivatePhoto({ data: p.id }), "Foto retirada")}>
            Retirar
          </button>
        </div>
      ))}
    </>
  );
}
type ItemKind = "Artículo" | "Vídeo" | "Short" | "Cobertura";
type Category = "futbol" | "formula-1" | "nba" | "tenis" | "nfl" | "motogp" | "historias";
function Review({ item, staff, run }: { item: Item; staff: boolean; run: Run }) {
  const review = staff && item.status === "review";
  return (
    <>
      <p>{item.excerpt}</p>
      <div className="whitespace-pre-wrap my-4">{item.content}</div>
      {item.thumb && <img src={item.thumb} alt="Miniatura" className="max-h-48" />}
      {item.preview ? (
        <video
          src={item.preview}
          controls
          playsInline
          className="max-h-[60vh] w-full object-contain"
        />
      ) : (
        item.video_url && <VideoEmbed url={item.video_url} dispatch />
      )}
      {item.stream && (
        <p>
          {item.stream} · {new Date(item.begins!).toLocaleString()} –{" "}
          {new Date(item.ends_at!).toLocaleString()}
        </p>
      )}
      {staff && item.stream && item.status === "published" && (
        <StreamControl item={item} run={run} />
      )}
      <form
        onSubmit={(e) => {
          const v = fields(e);
          const publish =
            (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "publish";
          if (publish && !confirm("¿Aprobar y publicar este contenido y la portada seleccionada?"))
            return;
          if (!publish && v.note.trim().length < 3) {
            alert("Indica los cambios solicitados");
            return;
          }
          run(
            () =>
              act({
                data: {
                  op: "review",
                  item: item.id,
                  decision: publish ? "publish" : "return",
                  note: v.note,
                  photo: v.photo || null,
                  version_at: item.updated_at,
                },
              }),
            publish ? "Publicado" : "Devuelto al corresponsal",
          );
        }}
      >
        {review && (
          <label>
            <input type="radio" name="photo" defaultChecked value="" /> Sin nueva portada
          </label>
        )}
        {item.photos.map((p) => (
          <label key={p.id}>
            <img className="max-h-56" src={p.url} alt="Archivo privado" />
            {review && (
              <>
                <input type="radio" name="photo" value={p.id} /> Autorizar como portada pública
              </>
            )}
          </label>
        ))}
        {review && (
          <>
            <label>
              Observaciones para el corresponsal
              <textarea name="note" maxLength={1000} />
            </label>
            <div className="flex flex-wrap gap-3">
              <button value="return">Solicitar cambios</button>
              <button value="publish">Aprobar y publicar</button>
            </div>
          </>
        )}
      </form>
      {item.status === "published" && <a href={"/noticia/" + item.slug}>Leer publicación ↗</a>}
    </>
  );
}
const status: Record<string, string> = {
  review: "En revisión",
  published: "Publicado",
  draft: "Borrador",
  scheduled: "Programado",
  archived: "Archivado",
};
export function Newsroom({ staff = false, loadStaffDesk, initialSection }: { staff?: boolean; loadStaffDesk?: (scope?: string) => Promise<Desk>; initialSection?: AdminSection }) {
  const [data, set] = useState<Desk>(),
    [id, choose] = useState(""),
    [msg, tell] = useState(""),
    [busy, lock] = useState(false);
  const [ticket, invite] = useState("");
  const [section, setSection] = useState<AdminSection>(staff ? initialSection ?? "people" : "people");
  useEffect(() => {
    if (staff) setSection(initialSection ?? "people");
  }, [staff, initialSection]);
  const [scope, selectDesk] = useState<Desk>();
  async function readStaff(scope?: string) {
    // Production staff uses the dedicated private RPC; the legacy adapter remains for isolated demos.
    return loadStaffDesk ? loadStaffDesk(scope) : desk({ data: scope ?? true });
  }
  async function manage(slug: string) {
    if (busy) return;
    if (
      scope &&
      document.querySelector(".studio-compose") &&
      !confirm("¿Salir de esta edición? Se perderán los cambios sin guardar.")
    )
      return;
    lock(true);
    tell("");
    try {
      if (!slug) {
        await refreshMain();
        selectDesk(undefined);
      } else {
        const next = await readStaff(slug);
        if (!next.admin || next.people[0]?.slug !== slug) throw Error();
        selectDesk(next);
      }
      window.scrollTo(0, 0);
    } catch {
      tell("No se pudo abrir esa redacción. Comprueba el acceso.");
    } finally {
      lock(false);
    }
  }
  async function recoverCovers() {
    if (busy) return;
    lock(true);
    tell("");
    try {
      const result = await recoverThumbnails();
      await refresh();
      tell(`Miniaturas: ${result.stored} recuperadas de ${result.checked} revisadas; ${result.unavailable + result.failed} pendientes.`);
    } catch {
      tell("No se pudieron recuperar las miniaturas. Intenta de nuevo.");
    } finally {
      lock(false);
    }
  }
  async function refreshMain() {
    const next = staff ? await readStaff() : await desk({ data: false });
    if (!Array.isArray(next?.people) || !Array.isArray(next.stories)) throw new Error("Respuesta incompleta. Vuelve a abrir Mi redacción.");
    set(next);
  }
  async function refresh() {
    if (scope) selectDesk(await readStaff(scope.people[0].slug));
    else await refreshMain();
  }
  const run: Run = async (fn, message) => {
    if (busy) return;
    lock(true);
    tell("");
    try {
      await fn();
      await refresh();
      tell(message);
    } catch (e) {
      tell(
        e instanceof Error && e.message.length < 160
          ? e.message
          : "Revisa los campos y los permisos de la cuenta.",
      );
    } finally {
      lock(false);
    }
  };
  useEffect(() => {
    let token = location.hash.slice(1);
    try { token ||= sessionStorage.getItem("dispatch-ticket") || ""; } catch { /* Navegación restringida */ }
    if (!staff && /^[a-f0-9-]{36}$/i.test(token)) {
      invite(token);
      return;
    }
    refresh().catch((error: unknown) => tell(staff
      ? error instanceof Error && error.message.length < 180 && error.message !== "Forbidden"
        ? error.message : "No se pudo abrir la redacción privada. Comprueba tu sesión y vuelve a intentar."
      : "No se pudo cargar tu redacción. Comprueba la conexión y que hayas entrado con tu cuenta de corresponsal. (R3)"));
  }, []);
  useEffect(() => {
    if (staff || busy || ticket || !data) return;
    let active = true;
    const sync = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await desk({ data: false });
        if (active && Array.isArray(next?.people) && Array.isArray(next.stories)) set(next);
      } catch {
        if (active)
          tell(
            "No pudimos actualizar tu redacción. Comprueba la conexión o inicia sesión de nuevo.",
          );
      }
    };
    const timer = setInterval(sync, 90000);
    window.addEventListener("focus", sync);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", sync);
    };
  }, [staff, busy, ticket, !!data]);
  if (!staff && !ticket && !data && !msg)
    return (
      <main className="creator">
        <p className="studio-width" role="status">
          Cargando tu redacción…
        </p>
      </main>
    );
  if (!staff && !ticket && data)
    return (
      <Creator
        d={data}
        busy={busy}
        msg={msg}
        run={run}
        clear={() => tell("")}
        attachments={(story) => <Attachments item={story} run={run} />}
        detail={(story, done) =>
          story.status === "draft" ? (
            <Editor key={story.id} item={story} d={data} run={run} choose={done} />
          ) : (
            <Review item={story} staff={false} run={run} />
          )
        }
      />
    );
  if (staff && data?.admin && scope?.admin && scope.people.length) {
    const p = scope.people[0];
    return (
      <>
        <div className="sticky top-0 z-40 flex flex-wrap items-center gap-2 bg-[#102744] text-white px-3 py-2 text-sm shadow">
          <strong className="max-sm:w-full sm:flex-1">
            Gestionando contenido en nombre de: {p.name}
          </strong>
          <select
            disabled={busy}
            className="rounded bg-white text-slate-900 max-w-full p-2 min-w-0 max-sm:flex-1 text-base"
            aria-label="Cambiar corresponsal"
            value={p.slug}
            onChange={(e) => manage(e.target.value)}
          >
            {data.people.map((x) => (
              <option key={x.slug} value={x.slug}>
                {x.name} · {x.city}
              </option>
            ))}
          </select>
          <button className="p-2 underline" disabled={busy} onClick={() => manage("")}>
            Regresar a Admin
          </button>
        </div>
        <Creator
          key={p.slug}
          d={{ ...scope, delegated: true }}
          busy={busy}
          msg={msg}
          run={run}
          clear={() => tell("")}
          attachments={() => null}
          detail={(story) => <Review item={story} staff run={run} />}
        />
      </>
    );
  }
  const item = data?.stories.find((s) => s.id === id);
  return (
    <main className="bureau bureau-desk max-w-5xl mx-auto px-4 py-8">
      <a href="/corresponsales">← Corresponsales</a>
      <header id="gestion" className="my-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-black text-3xl">{staff ? "Red de corresponsales" : "Mi redacción"}</h1>
          {staff && data?.admin && <p className="text-sm text-muted-foreground mt-1">Administración de colaboradores y coberturas</p>}
        </div>
        {staff && data?.admin && <a className="inline-flex items-center gap-2 rounded-lg border bg-card px-4 py-3 text-sm font-bold" href="/mi-redaccion?vista=colaborador"><Eye size={17}/> Ver como colaborador</a>}
      </header>
      {staff && data?.admin && (
        <div className="bureau-admin-nav-wrap">
        <nav aria-label="Gestión de corresponsales" className="bureau-admin-nav">
          {adminSections.map(({id: tab, label, icon: Icon}) => (
            <button type="button" key={tab} disabled={busy} aria-pressed={section === tab} onClick={() => setSection(tab)}>
              <Icon size={17} aria-hidden="true"/><span>{label}</span>
            </button>
          ))}
        </nav>
        </div>
      )}
      {staff && !data && !msg && <p role="status">Cargando red de corresponsales…</p>}
      {staff && !data && msg && <button type="button" onClick={() => run(async () => {}, "Actualizado")}>Reintentar</button>}
      {msg && (
        <p role="status" className="sticky top-3 z-20 bg-amber-100 text-amber-950 p-3 rounded">
          {msg}
        </p>
      )}
      {!staff && !ticket && !data && msg && (
        <a className="block rounded-xl bg-primary p-4 text-center font-bold text-primary-foreground" href="/mi-redaccion">Volver a abrir Mi redacción</a>
      )}
      <fieldset disabled={busy} className="min-w-0">
        {ticket && (
          <button
            onClick={() =>
              run(async () => {
                await act({ data: { op: "join", ticket } });
                invite("");
                sessionStorage.removeItem("dispatch-ticket");
                history.replaceState(null, "", location.pathname);
              }, "Invitación aceptada")
            }
          >
            Aceptar invitación con mi cuenta
          </button>
        )}{" "}
        {ticket && (
          <button
            onClick={() => {
              sessionStorage.removeItem("dispatch-ticket");
              location.replace("/mi-redaccion");
            }}
          >
            Descartar enlace
          </button>
        )}
        {data && (
          <>
            {staff && data.admin && <Manage d={data} run={run} manage={manage} section={section} setSection={setSection} />}
            {data.admin && (
              <section hidden={staff && section !== "tools"} aria-label="Herramientas">
                <div className="bureau-admin-heading"><h2>Herramientas de administración</h2></div>
                <button type="button" onClick={recoverCovers}>Recuperar miniaturas faltantes</button>
                <VideoLimits d={data} run={run} />
                <details>
                  <summary>Registro de transmisiones</summary>
                  {data.history?.map((x, i) => (
                    <p className="text-sm" key={i}>
                      {new Date(x.at_time).toLocaleString("es")} · {x.bureau} ·{" "}
                      {x.action === "Cancelada" ? "Suspendida" : x.action} ·{" "}
                      {data.stories.find((s) => s.id === x.item)?.title}
                    </p>
                  ))}
                </details>
              </section>
            )}
            <section hidden={staff && data.admin && section !== "publications"} aria-label="Publicaciones">
              <div className="bureau-admin-heading"><h2>Publicaciones</h2><button type="button" disabled={data.storiesUnavailable} onClick={() => choose("quick")}>Publicación rápida</button></div>
              {data.storiesUnavailable ? <div role="alert" className="rounded-lg border p-4"><p>No se pudo cargar la lista privada de publicaciones. Puedes seguir editando colaboradores, proyectos e invitaciones.</p><button type="button" onClick={() => run(async () => {}, "Consulta actualizada")}>Reintentar publicaciones</button></div> : <>
            {data.stories.length === 250 && (
              <small>Resumen de las 250 entregas más recientes</small>
            )}
            <div className="grid grid-cols-3 gap-2 my-6">
              {["draft", "review", "published"].map((k) => (
                <div key={k} className="rounded-lg bg-secondary p-3 text-xs">
                  {status[k]}
                  <strong className="block text-2xl">
                    {data.stories.filter((s) => s.status === k).length}
                  </strong>
                </div>
              ))}
            </div>
            <div className="grid md:grid-cols-[15rem_minmax(0,1fr)] gap-5">
              <aside>
                {!staff && <button onClick={() => choose("")}>+ Nuevo contenido</button>}
                {!staff && <a className="block" href="/studio">Publicar ahora o programar en Instagram y TikTok (Studio)</a>}
                {!staff && <a className="block" href="/estadisticas-redes">Estadísticas de mis vídeos en redes</a>}
                {!staff && <a className="block font-semibold text-red-600" href="/mi-directo">🔴 Mi directo (YouTube + TikTok)</a>}
                {staff && data.admin && (
                  <a className="block" href={"/mis-estadisticas"}>
                    Ver estadísticas
                  </a>
                )}
                <button onClick={() => run(async () => {}, "Actualizado")}>Actualizar</button>
                {data.stories.map((s) => (
                  <button
                    className="story"
                    aria-pressed={id === s.id}
                    key={s.id}
                    onClick={() => choose(s.id)}
                  >
                    <small className="block text-primary">
                      {status[s.status]} · {s.bureau} · {formatOf(s)}
                    </small>
                    {s.title}
                  </button>
                ))}
              </aside>
              <section>
                {item && (
                  <>
                    <h2 className="text-xl font-black">{item.title}</h2>
                    <p>
                      {status[item.status]} · {formatOf(item)} ·{" "}
                      {data.people.find((p) => p.slug === item.bureau)?.name}
                    </p>
                    {data.admin && item.status === "published" && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm("¿Retirar esta publicación del portal y archivarla?"))
                            run(async () => {
                              await act({ data: { op: "withdraw", item: item.id } });
                              choose("");
                            }, "Publicación retirada del portal");
                        }}
                      >
                        Retirar del portal
                      </button>
                    )}
                    {item.feedback && <p className="p-3 bg-secondary">{item.feedback}</p>}
                  </>
                )}
                {data.people.length > 0 &&
                (id === "quick" || (item?.quick && item.status === "draft")) ? (
                  <Quick key={id} d={data} staff={staff} item={item} choose={choose} run={run} />
                ) : !staff && data.people.length === 0 ? (
                  <p>Falta vincular tu perfil. Contacta con la administración.</p>
                ) : !staff && (!item || item.status === "draft") ? (
                  <Editor key={item?.id || "new"} item={item} d={data} run={run} choose={choose} />
                ) : item ? (
                  <Review key={id} item={item} staff={staff} run={run} />
                ) : (
                  <p>Selecciona una entrega para revisarla.</p>
                )}
              </section>
            </div>
              </>}
            </section>
          </>
        )}
      </fieldset>
    </main>
  );
}

/** Read-only simulation using the real contributor UI, without assuming their identity. */
export function CollaboratorPreview({ initial, loadStaffDesk }: {
  initial?: string; loadStaffDesk: (scope?: string) => Promise<Desk>;
}) {
  const [people, setPeople] = useState<Desk["people"]>([]);
  const [selected, setSelected] = useState(initial || "");
  const [preview, setPreview] = useState<Desk>();
  const [loadingList, setLoadingList] = useState(true);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const readOnly = () => setMessage("Vista previa: no se guardaron cambios ni se publicó contenido.");
  const runPreview = previewRun(readOnly);
  useEffect(() => {
    let active = true;
    setLoadingList(true);
    setError("");
    loadStaffDesk().then(d => {
      if (!active) return;
      if (!d.admin) throw Error("Forbidden");
      setPeople(d.people);
      setSelected(old => d.people.some(p => p.slug === old) ? old : d.people.length === 1 ? d.people[0].slug : "");
    }).catch(() => {
      if (active) setError("No se pudo cargar la lista de colaboradores.");
    }).finally(() => { if (active) setLoadingList(false); });
    return () => { active = false; };
  }, [attempt]);
  useEffect(() => {
    let active = true;
    setPreview(undefined);
    setMessage("");
    if (!selected || !people.some(p => p.slug === selected)) { setLoadingPreview(false); return; }
    setLoadingPreview(true);
    setError("");
    loadStaffDesk(selected).then(d => {
      if (!active) return;
      setPreview(asCollaboratorPreview(d, selected));
    }).catch(() => {
      if (active) setError("No se pudo abrir esta vista previa. Intenta de nuevo.");
    }).finally(() => { if (active) setLoadingPreview(false); });
    return () => { active = false; };
  }, [selected, people, attempt]);
  return (
    <>
      <div className="sticky top-0 z-40 bg-[#102744] text-white px-4 py-3 shadow">
        <div className="mx-auto max-w-5xl flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-36">
            <strong className="flex items-center gap-2"><Eye size={17}/> Vista como colaborador</strong>
            <p className="text-xs text-white/85">Solo lectura · tu cuenta sigue siendo Admin.</p>
          </div>
          <select className="rounded bg-white text-slate-900 p-2 max-w-full min-w-0 text-base" aria-label="Seleccionar colaborador para vista previa" value={selected} onChange={e => setSelected(e.target.value)}>
            <option value="">Elige un colaborador</option>
            {people.map(p => <option key={p.slug} value={p.slug}>{p.name} · {p.city}</option>)}
          </select>
          <a className="inline-flex items-center justify-center rounded bg-white text-[#102744] font-bold px-4 py-2 text-sm" href="/admin/corresponsales">Regresar a Admin</a>
        </div>
      </div>
      {error ? <div className="mx-auto max-w-3xl p-6" role="alert"><p>{error}</p><button className="mt-3 rounded bg-primary px-4 py-2 text-primary-foreground" onClick={() => retry(x => x + 1)}>Reintentar</button></div>
        : loadingList || loadingPreview ? <p className="mx-auto max-w-3xl p-6" role="status">Cargando vista previa…</p>
        : !preview ? <p className="mx-auto max-w-3xl p-6">{people.length ? "Selecciona un colaborador para ver su redacción." : "No hay colaboradores. Crea uno desde el panel de administración."}</p>
        : <div onSubmitCapture={e => { e.preventDefault(); e.stopPropagation(); readOnly(); }}>
            <Creator key={selected} d={preview} busy={false} msg={message} run={runPreview}
              clear={() => setMessage("")}
              attachments={story => <Attachments item={story} run={runPreview} />}
              detail={(story, done) => story.status === "draft"
                ? <Editor key={story.id} item={story} d={preview} run={runPreview} choose={done} />
                : <Review item={story} staff={false} run={runPreview} />}
            />
          </div>}
    </>
  );
}
