import { BureauPhoto } from "./BureauPhoto";
import { LivePermissions } from "./LiveDesk";
import { Creator } from "./Creator";
import { formatOf } from "@/lib/creator";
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
function Manage({ d, run, manage }: { d: Desk; run: Run; manage: (slug: string) => void }) {
  const [person, setPerson] = useState(d.people[0]?.slug || "");
  const [series, setSeries] = useState(d.projects[0]?.slug || "");
  const who = d.people.find((p) => p.slug === person),
    show = d.projects.find((p) => p.slug === series);
  return (
    <>
      <details>
        <summary>Perfiles y corresponsales</summary>
        <select
          aria-label="Seleccionar perfil"
          value={person}
          onChange={(e) => setPerson(e.target.value)}
        >
          <option value="">+ Crear perfil</option>
          {d.people.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name} · {p.visible ? "visible" : "oculto"}
            </option>
          ))}
        </select>
        {who && (
          <button type="button" onClick={() => manage(who.slug)}>
            Gestionar contenido
          </button>
        )}
        <form
          key={person}
          onSubmit={(e) => {
            const { portraitFile, coverFile, portrait_y, ...v } = fields(e);
            run(async () => {
              await act({
                data: {
                  op: "profile",
                  portraitFile,
                  coverFile,
                  value: {
                    ...v,
                    portrait_y: portrait_y ? Number(portrait_y) : null,
                    visible: !!v.visible,
                  } as Person,
                },
              });
              setPerson(v.slug);
            }, "Perfil guardado");
          }}
        >
          <label>
            Identificador web
            <input
              required
              pattern="[a-z0-9][a-z0-9-]{1,79}"
              name="slug"
              readOnly={!!who}
              defaultValue={person}
            />
          </label>
          {(["name", "city", "country", "youtube", "instagram", "tiktok"] as const).map((k, i) => (
            <label key={k}>
              {["Firma pública", "Ciudad", "País", "YouTube", "Instagram", "TikTok"][i]}
              <input
                type={i > 2 ? "url" : "text"}
                name={k}
                required={i < 3}
                defaultValue={who?.[k]}
              />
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
        {who?.linked && <LivePermissions p={who} run={run} />}
        {who?.linked && (
          <div className="flex flex-wrap gap-3">
            {[false, true].map((enabled) => (
              <button
                key={String(enabled)}
                onClick={() =>
                  run(
                    () => act({ data: { op: "access", handle: person, enabled } }),
                    enabled ? "Acceso habilitado" : "Acceso suspendido",
                  )
                }
              >
                {enabled ? "Reactivar acceso" : "Suspender acceso"}
              </button>
            ))}
          </div>
        )}
      </details>
      <details>
        <summary>Proyectos y patrocinio</summary>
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
      </details>
      <details>
        <summary>Invitaciones · {d.invites.length}</summary>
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
          <select required name="bureau" aria-label="Perfil sin cuenta">
            {d.people
              .filter((p) => !p.linked)
              .map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name}
                </option>
              ))}
          </select>
          <input name="email" type="email" placeholder="Correo de la invitación" required />
          <button>Crear enlace</button>
        </form>
        {d.invites.map((i) => (
          <div key={i.id} className="mt-4">
            <b>{i.email}</b> · {i.bureau} · vence {new Date(i.expires).toLocaleDateString("es")}
            <input
              aria-label="Enlace privado"
              readOnly
              onFocus={(e) => e.target.select()}
              value={location.origin + "/mi-redaccion#" + i.id}
            />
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
      </details>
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
          />
        </label>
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
export function Newsroom({ staff = false }: { staff?: boolean }) {
  const [data, set] = useState<Desk>(),
    [id, choose] = useState(""),
    [msg, tell] = useState(""),
    [busy, lock] = useState(false);
  const [ticket, invite] = useState("");
  const [scope, selectDesk] = useState<Desk>();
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
        const next = await desk({ data: slug });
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
    const next = await desk({ data: staff });
    if (!Array.isArray(next?.people) || !Array.isArray(next.stories)) throw new Error("Respuesta incompleta. Vuelve a abrir Mi redacción.");
    set(next);
  }
  async function refresh() {
    if (scope) selectDesk(await desk({ data: scope.people[0].slug }));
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
    refresh().catch(() => tell(staff ? "Necesitas una invitación activa o permisos editoriales." : "No se pudo cargar tu redacción. Comprueba la conexión y que hayas entrado con tu cuenta de corresponsal. (R3)"));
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
            Salir<span className="hidden sm:inline"> de la gestión</span>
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
      {staff && data?.admin && (
        <section id="gestion" className="my-5 space-y-2">
          <h2 className="font-display text-2xl">Redacciones</h2>
          {data.people.map((p) => (
            <div
              key={p.slug}
              className="rounded-xl border p-3 flex flex-wrap items-center gap-3 bg-card"
            >
              <div className="flex-1 min-w-36">
                <strong>{p.name}</strong>
                <div className="text-muted-foreground text-sm">
                  {p.city} · {p.country}
                  {p.visible ? "" : " · Privado"}
                </div>
              </div>
              <button type="button" disabled={busy} onClick={() => manage(p.slug)}>
                Gestionar contenido
              </button>
            </div>
          ))}
        </section>
      )}
      <h1 className="font-black text-3xl my-4">
        {staff ? "Red de corresponsales" : "Mi redacción"}
      </h1>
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
            <button onClick={() => choose("quick")}>Publicación rápida</button>
            {data.admin && (
              <button type="button" onClick={recoverCovers}>
                Recuperar miniaturas de YouTube faltantes
              </button>
            )}
            {data.admin && <VideoLimits d={data} run={run} />}
            {data.admin && <Manage d={data} run={run} manage={manage} />}
            {data.admin && (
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
            )}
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
                {(!staff || data.admin) && (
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
          </>
        )}
      </fieldset>
    </main>
  );
}
