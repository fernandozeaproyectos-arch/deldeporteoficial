import { useState, useEffect, useRef } from "react";
import { quick, changeLive } from "@/lib/bureau.functions";
import { uploadMedia, mediaCommand } from "@/lib/dispatch-upload";
import { social, sizeLimits, streamStates } from "@/lib/dispatch-media";
import type { Desk } from "@/lib/bureau";
import { VideoEmbed } from "./VideoEmbed";
import { CATEGORIES } from "@/lib/categories";
type Item = Desk["stories"][number];
type Run = (fn: () => Promise<unknown>, message: string) => void;
function thumbnail(source: HTMLVideoElement | HTMLImageElement) {
  const canvas = document.createElement("canvas");
  const [w, h] =
    source instanceof HTMLVideoElement
      ? [source.videoWidth, source.videoHeight]
      : [source.naturalWidth, source.naturalHeight];
  const ratio = Math.min(1, 1600 / Math.max(w, h));
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(Error("Selecciona una miniatura"))),
      "image/jpeg",
      0.88,
    ),
  );
}
function usePreview(file?: Blob) {
  const [url, set] = useState("");
  useEffect(() => {
    const u = file ? URL.createObjectURL(file) : "";
    set(u);
    return () => {
      if (u) URL.revokeObjectURL(u);
    };
  }, [file]);
  return url;
}
const localDate = (date?: string) =>
  date
    ? new Date(Date.parse(date) - new Date(date).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : "";
export function Quick({
  d,
  item,
  staff,
  run,
  choose,
}: {
  d: Desk;
  item?: Item;
  staff: boolean;
  run: Run;
  choose: (id: string) => void;
}) {
  const [kind, K] = useState(item?.kind || "Vídeo"),
    [bureau, B] = useState(item?.bureau || d.people[0]?.slug || "");
  const projects = d.projects.filter((p) => p.bureau === bureau);
  const [project, P] = useState(item?.series || projects[0]?.slug || "");
  const [link, L] = useState(item?.asset ? "" : item?.video_url || ""),
    [movie, M] = useState<File>(),
    [photo, F] = useState<Blob>();
  const [progress, R] = useState(0),
    [warning, W] = useState(""),
    [ready, V] = useState(false);
  const [status, S] = useState(item?.stream || "Programada");

  const limits = d.limits || sizeLimits(),
    live = kind === "Directo",
    video = kind === "Vídeo",
    preview = usePreview(movie),
    poster = usePreview(photo);
  const cache = useRef(new WeakMap<Blob, string>());
  async function saveFile(blob: Blob) {
    const id = cache.current.get(blob) || (await uploadMedia(blob, R));
    cache.current.set(blob, id);
    return id;
  }
  function select(file?: File) {
    if (!file) return;
    R(0);
    W("");
    V(false);
    M(undefined);
    F(undefined);
    if (file.size > limits.bytes) {
      W("El archivo supera el límite");
      return;
    }
    if (!/\.(mp4|mov)$/i.test(file.name)) {
      W("Selecciona MP4 o MOV");
      return;
    }
    M(file);
    L("");
  }
  async function picture(file?: File) {
    if (!file) return;
    R(0);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10485760) {
      W("Usa JPG, PNG o WebP hasta 10 MiB");
      return;
    }
    const img = new Image();
    img.src = URL.createObjectURL(file);
    try {
      await img.decode();
      F(await thumbnail(img));
      W("");
    } catch {
      W("No se pudo leer la foto");
    } finally {
      URL.revokeObjectURL(img.src);
    }
  }
  return (
    <form
      className="border-y py-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          val = (key: string) => String(f.get(key) || "").trim();
        const mode =
          ((e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") as
            | "draft"
            | "publish"
            | "review") || "draft";
        if (mode === "publish" && !confirm("¿Aprobar y publicar con la firma seleccionada?"))
          return;
        run(
          async () => {
            R(0);
            if (movie && video && !ready) throw Error("Comprueba el formato y la duración");
            if (live || (video && !movie && !item?.asset)) {
              const source = social(link);
              if (
                !source ||
                (live &&
                  (!["YouTube", "TikTok LIVE"].includes(source.name) ||
                    (source.vertical && source.name === "YouTube")))
              )
                throw Error("Comprueba el enlace del vídeo o directo.");
            }
            if (
              mode === "publish" &&
              live &&
              status === "En vivo" &&
              (val("confirmed") !== "on" ||
                Date.parse(val("begins")) > Date.now() ||
                Date.parse(val("ends")) <= Date.now())
            )
              throw Error("Confirma el directo y comprueba el horario");
            if (kind === "Fotografía" && !photo && !item?.poster)
              throw Error("Selecciona una foto");
            if (live && Date.parse(val("ends")) <= Date.parse(val("begins")))
              throw Error("El fin debe ser posterior al inicio");
            const asset = video
              ? movie
                ? await saveFile(movie)
                : link
                  ? null
                  : item?.asset || null
              : null;
            const posterId = photo ? await saveFile(photo) : item?.poster || null;
            const id = await quick({
              data: {
                item: item?.id || null,
                version: item?.updated_at || null,
                title: val("title"),
                description: val("description"),
                category: val("category"),
                kind: kind as any,
                bureau,
                project,
                topic: val("topic"),
                body: val("body"),
                recorded: val("recorded") || null,
                mode,
                asset,
                poster: posterId,
                url: video || live ? link : "",
                stream: live ? (status as any) : null,
                begins: live ? new Date(val("begins")).toISOString() : null,
                ends: live ? new Date(val("ends")).toISOString() : null,
                confirmed: val("confirmed") === "on",
              },
            });
            choose(id);
          },
          mode === "publish"
            ? "Publicación aprobada"
            : mode === "review"
              ? "Enviado a revisión"
              : "Borrador guardado",
        );
      }}
    >
      <h2 className="text-2xl font-display">Publicación rápida</h2>
      <div className="grid gap-2 sm:grid-cols-2">
        <label>
          Formato
          <select
            value={kind}
            onChange={(e) => {
              K(e.target.value);
              M(undefined);
              F(undefined);
              L("");
              W("");
            }}
          >
            {["Vídeo", "Fotografía", "Artículo", "Directo"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Autor
          <select
            disabled={!!item || !staff}
            value={bureau}
            onChange={(e) => {
              B(e.target.value);
              P(d.projects.find((p) => p.bureau === e.target.value)?.slug || "");
            }}
          >
            {d.people.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {video && (
        <div
          className="rounded border border-dashed p-3"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            select(e.dataTransfer.files[0]);
          }}
        >
          <label>
            Selecciona o arrastra un vídeo
            <input
              type="file"
              accept="video/mp4,video/quicktime,.mov,.mp4"
              onChange={(e) => select(e.target.files?.[0])}
            />
          </label>
          <small>
            MP4 o MOV H.264 · hasta {limits.bytes / 1000000} MB y {limits.seconds / 60} min.
            Horizontal o vertical. Para reanudar, selecciona el mismo archivo en este navegador y
            repite el envío.
          </small>
          {(preview || item?.preview) && !link && (
            <video
              src={preview || item?.preview}
              playsInline
              controls
              className="mx-auto max-h-[55vh] max-w-full"
              onError={() => {
                V(false);
                W("Convierte el vídeo a MP4 H.264 para reproducirlo.");
              }}
              onLoadedData={(e) => {
                const el = e.currentTarget;
                if (!Number.isFinite(el.duration) || el.duration > limits.seconds) {
                  V(false);
                  W("Duración no admitida");
                  return;
                }
                V(true);
                if (!photo && !item?.poster && preview)
                  thumbnail(el)
                    .then((blob) => F((existing) => existing || blob))
                    .catch(() => W("Selecciona una portada manual"));
              }}
            />
          )}
          {movie && (
            <button
              type="button"
              onClick={() => {
                M(undefined);
                F(undefined);
                W("");
              }}
            >
              Quitar archivo
            </button>
          )}
        </div>
      )}
      {(video || live) && !movie && (
        <label>
          {live
            ? "Enlace de YouTube Live o TikTok LIVE"
            : "O pega un enlace de YouTube, TikTok o Instagram"}
          <input type="url" value={link} onChange={(e) => L(e.target.value.trim())} />
          {social(link)?.name}
        </label>
      )}
      {social(link) && <VideoEmbed url={link} dispatch />}
      {warning && <p role="alert">{warning}</p>}
      <label>
        {kind === "Fotografía" ? "Fotografía" : "Portada opcional"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => picture(e.target.files?.[0])}
        />
      </label>
      {(poster || item?.thumb) && (
        <img src={poster || item?.thumb} alt="Portada" className="max-h-40" />
      )}
      <label>
        Título
        <input name="title" required minLength={3} maxLength={220} defaultValue={item?.title} />
      </label>
      <label>
        Descripción breve
        <textarea name="description" required maxLength={500} defaultValue={item?.excerpt} />
      </label>
      {kind === "Artículo" && (
        <label>
          Texto
          <textarea name="body" rows={7} required defaultValue={item?.content} />
        </label>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          Proyecto
          <select value={project} onChange={(e) => P(e.target.value)}>
            <option value="">Sin proyecto</option>
            {projects.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Cobertura
          <select key={project} name="topic" defaultValue={item?.topic || ""}>
            <option value="">General</option>
            {projects
              .find((p) => p.slug === project)
              ?.topics?.split(",")
              .map((t) => (
                <option key={t}>{t.trim()}</option>
              ))}
          </select>
        </label>
        <label>
          Deporte
          <select name="category" defaultValue={item?.category || "futbol"}>
            {CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {!live && (
          <label>
            Fecha de grabación
            <input
              type="date"
              name="recorded"
              defaultValue={item?.recorded || new Date().toISOString().slice(0, 10)}
            />
          </label>
        )}
        {live && (
          <>
            <label>
              Inicio local
              <input
                type="datetime-local"
                required
                name="begins"
                defaultValue={localDate(item?.begins || new Date().toISOString())}
              />
            </label>
            <label>
              Vencimiento local
              <input
                type="datetime-local"
                name="ends"
                required
                defaultValue={localDate(
                  item?.ends_at || new Date(Date.now() + 3600000).toISOString(),
                )}
              />
            </label>
            <label>
              Estado solicitado
              <select value={status} onChange={(e) => S(e.target.value)}>
                {streamStates.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            {staff && status === "En vivo" && (
              <label>
                <input type="checkbox" name="confirmed" /> Comprobé la emisión en origen
              </label>
            )}
          </>
        )}
      </div>
      {progress === -1 && <p role="status">Comprobando archivo para reanudar…</p>}
      {progress > 0 && (
        <>
          <span role="status">{progress === 99 ? "Verificando vídeo…" : progress + " %"}</span>
          <progress className="w-full" aria-label="Carga" value={progress} max="100" />
        </>
      )}
      <div className="flex gap-2 flex-wrap">
        <button value="draft">Guardar borrador</button>
        <button value="review">Enviar a revisión</button>
        {staff && <button value="publish">Aprobar y publicar</button>}
      </div>
    </form>
  );
}
export function StreamControl({ item, run }: { item: Item; run: Run }) {
  return (
    <div className="flex gap-2 flex-wrap">
      {streamStates.map((state) => (
        <button
          key={state}
          onClick={() => {
            if (state === "En vivo" && !confirm("¿Comprobaste que el directo ya está emitiendo?"))
              return;
            run(
              () => changeLive({ data: { item: item.id, state, verified: state === "En vivo" } }),
              "Estado actualizado",
            );
          }}
        >
          {state}
        </button>
      ))}
    </div>
  );
}
export function VideoLimits({ d, run }: { d: Desk; run: Run }) {
  const limits = d.limits || sizeLimits();
  return (
    <details className="my-4 rounded border p-3">
      <summary className="cursor-pointer font-bold">Límites de vídeo</summary>
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          run(
            () =>
              mediaCommand({
                op: "limits",
                mb: Number(form.get("mb")),
                seconds: 60 * Number(form.get("minutes")),
              }),
            "Límites de vídeo actualizados",
          );
        }}
      >
        <label>
          Tamaño máximo (MB)
          <input
            required
            type="number"
            min={1}
            max={2000}
            defaultValue={limits.bytes / 1000000}
            name="mb"
          />
        </label>
        <label>
          Duración máxima (minutos)
          <input
            required
            type="number"
            min={1}
            max={60}
            defaultValue={limits.seconds / 60}
            name="minutes"
          />
        </label>
        <small>
          Hasta 2 GB y 60 minutos. Se aplica a nuevas cargas y a las que aún no hayan terminado.
        </small>
        <button>Guardar límites</button>
      </form>
    </details>
  );
}
