import { fingerprint } from "@/lib/resumable";
import { inspectLocalMovie, MovieError } from "@/lib/movie-check";
import { duplicate, formatOf, projectFor, tikLive, type Prefill } from "@/lib/creator";
import { CloudUpload, Radio, ImagePlus } from "lucide-react";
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
  initial,
  d,
  item,
  staff,
  run,
  choose,
}: {
  initial?: Prefill;
  d: Desk;
  item?: Item;
  staff: boolean;
  run: Run;
  choose: (id: string) => void;
}) {
  const delegated = !!d.delegated;
  const [requestId] = useState(() => crypto.randomUUID());
  const [gallery, setGallery] = useState<{ id?: string; blob?: Blob; url?: string }[]>(
    item?.gallery || [],
  );
  const [plan, setPlan] = useState(localDate(item?.scheduled_at || undefined));
  async function addPhotos(list: File[]) {
    if (!list.length) return;
    if (list.length + gallery.length > 11) {
      W("Elige hasta 11 fotos adicionales.");
      return;
    }
    setCapturing(true);
    W("");
    try {
      const added: { blob: Blob }[] = [];
      for (const file of list) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10485760)
          throw Error();
        const image = new Image();
        image.src = URL.createObjectURL(file);
        try {
          await image.decode();
          added.push({ blob: await thumbnail(image) });
        } finally {
          URL.revokeObjectURL(image.src);
        }
      }
      setGallery((prev) => [...prev, ...added]);
    } catch {
      W("Revisa las fotos. Usa JPG, PNG o WebP de hasta 10 MB por archivo.");
    } finally {
      setCapturing(false);
    }
  }
  const format = item ? formatOf(item) : initial?.format || "Video";
  const tag = format === "Short" || format === "Entrevista" ? format : "";
  const [kind, K] = useState(
      item?.kind ||
        (format === "En vivo" ? "Directo" : tag || format === "Video" ? "Vídeo" : format),
    ),
    [bureau, B] = useState(item?.bureau || d.people[0]?.slug || "");
  const projects = d.projects.filter((p) => p.bureau === bureau);
  const [project, P] = useState(
    delegated && item ? item.series || "" : item?.series || projectFor(d, bureau),
  );
  const [link, L] = useState(item?.asset ? "" : item?.video_url || initial?.url || ""),
    [movie, M] = useState<File>(),
    [photo, F] = useState<Blob>();
  const [inspection, inspect] = useState<{ file: File; error?: string; hevc?: boolean }>();
  useEffect(() => {
    if (!movie) {
      inspect(undefined);
      return;
    }
    let active = true;
    inspectLocalMovie(movie, d.limits?.seconds || 3600)
      .then((hevc) => {
        if (!active) return;
        inspect({ file: movie, hevc });
        void fingerprint(movie).catch(() => {});
      })
      .catch((e) => {
        if (active)
          inspect({
            file: movie,
            error:
              e instanceof MovieError
                ? e.message
                : "No se pudo leer el archivo. Descárgalo al teléfono y vuelve a elegirlo.",
          });
      });
    return () => {
      active = false;
    };
  }, [movie, d.limits?.seconds]);
  const [progress, R] = useState(-2),
    [warning, W] = useState(""),
    [ready, V] = useState(false);
  const [status, S] = useState(item?.stream || (staff ? "Programada" : "En vivo"));

  const limits = d.limits || sizeLimits(),
    live = kind === "Directo",
    video = kind === "Vídeo",
    preview = usePreview(movie),
    poster = usePreview(photo);
  const isPublic =
    !!d.people.find((p) => p.slug === bureau)?.visible &&
    (!project || !!projects.find((p) => p.slug === project)?.visible);
  const published = item?.status === "published";
  const player = useRef<HTMLVideoElement>(null);
  const choice = useRef(0);
  const [capturing, setCapturing] = useState(false);
  const [frame, setFrame] = useState("");

  const hasPlayer = video && !!(preview || item?.preview) && !link;
  function clearCover() {
    choice.current++;
    setFrame("");

    setCapturing(false);
    F(undefined);
  }
  const [position, setPosition] = useState(0);
  const [lengthSeconds, setLengthSeconds] = useState(0);
  function seekTo(seconds: number) {
    const el = player.current;
    if (!el || !ready) return;
    el.pause();
    el.currentTime = Math.max(0, Math.min(el.duration - 0.001, seconds));
    setPosition(el.currentTime);
  }
  async function capture() {
    const el = player.current;
    if (!el) return;
    el.pause();
    const t = el.currentTime;
    const token = ++choice.current;
    setCapturing(true);
    try {
      if (el.seeking || el.readyState < 2) {
        const deadline = performance.now() + 3000;
        while (el.seeking || el.readyState < 2) {
          if (token !== choice.current) return;
          if (performance.now() > deadline) throw Error();
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
      }
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      if (token !== choice.current) return;
      if (el.seeking || Math.abs(el.currentTime - t) > 0.05) throw Error();
      const image = await thumbnail(el);
      if (token !== choice.current) return;
      F(image);
      setFrame(
        Math.floor(t / 60) +
          ":" +
          String(Math.floor(t % 60)).padStart(2, "0") +
          "," +
          (Math.floor(t * 10) % 10),
      );
      W("");
    } catch {
      if (token === choice.current)
        W("No se pudo extraer esta imagen. Elige otro momento o sube una foto.");
    } finally {
      if (token === choice.current) setCapturing(false);
    }
  }
  const cache = useRef(new WeakMap<Blob, string>());
  async function saveFile(blob: Blob) {
    const id =
      cache.current.get(blob) || (await uploadMedia(blob, movie && blob !== movie ? () => {} : R));
    cache.current.set(blob, id);
    return id;
  }
  function select(file?: File) {
    if (!file) return;
    R(-2);
    W("");
    V(false);
    M(undefined);
    clearCover();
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
    R(-2);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10485760) {
      W("Usa JPG, PNG o WebP hasta 10 MiB");
      return;
    }
    const token = ++choice.current;
    setCapturing(true);
    const img = new Image();
    img.src = URL.createObjectURL(file);
    try {
      await img.decode();
      const image = await thumbnail(img);
      if (token !== choice.current) return;
      F(image);
      setFrame("");
      W("");
    } catch {
      if (token === choice.current) W("No se pudo leer la foto");
    } finally {
      if (token === choice.current) setCapturing(false);
      URL.revokeObjectURL(img.src);
    }
  }
  const coverPicker = (
    <>
      <label className="creator-file">
        <ImagePlus size={22} /> Subir imagen de portada
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            void picture(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {(poster || item?.thumb) && (
        <figure className="flex items-center gap-3 my-2">
          <img
            src={poster || item?.thumb}
            alt="Portada"
            className="max-h-32 max-w-[45%] rounded-lg object-contain"
          />
          <figcaption role="status">
            {frame ? "Miniatura elegida · " + frame : "Portada seleccionada"}
          </figcaption>
        </figure>
      )}
    </>
  );
  return (
    <form
      className="border-y py-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (capturing) return;
        if (movie && video && (inspection?.file !== movie || inspection.error || !ready)) {
          return;
        }
        const f = new FormData(e.currentTarget),
          val = (key: string) => String(f.get(key) || "").trim();
        const mode =
          ((e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") as
            | "direct"
            | "draft"
            | "schedule"
            | "publish"
            | "review") || "draft";
        if (delegated && mode === "schedule" && (!plan || Date.parse(plan) <= Date.now())) {
          W("Selecciona una fecha futura en tu hora local.");
          return;
        }
        if (
          delegated &&
          mode === "publish" &&
          !confirm("¿Publicar ahora con la firma de " + d.people[0].name + "?")
        )
          return;
        if (
          !delegated &&
          mode === "publish" &&
          !confirm("¿Aprobar y publicar con la firma seleccionada?")
        )
          return;
        run(
          async () => {
            R(-2);
            if (
              kind === "Artículo" &&
              !val("title") &&
              !val("description") &&
              !val("body") &&
              !photo &&
              !item?.poster &&
              !link
            )
              throw Error("Añade texto, una foto o un enlace para compartir el artículo.");
            if (!staff && video && link && duplicate(d.stories, link, item?.id))
              throw Error("Ya tienes este enlace en Mis publicaciones.");
            if (video && social(link)?.name === "TikTok LIVE")
              throw Error("Selecciona En vivo para una transmisión.");
            if (kind === "Artículo" && link && !social(link))
              throw Error("Comprueba el enlace de video en Más opciones.");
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
              (mode === "publish" || mode === "direct") &&
              live &&
              status === "En vivo" &&
              ((staff && val("confirmed") !== "on") ||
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
            const galleryIds: string[] = [];
            if (delegated && kind === "Fotografía") {
              for (const entry of gallery)
                galleryIds.push(entry.id || (await saveFile(entry.blob!)));
            }
            const id = await quick({
              data: {
                ...(delegated
                  ? {
                      delegated: true,
                      authorized: f.has("authorized"),
                      requestId,
                      ...(mode === "schedule" ? { scheduledAt: new Date(plan).toISOString() } : {}),
                      ...(kind === "Fotografía" ? { gallery: galleryIds } : {}),
                    }
                  : {}),
                item: item?.id || null,
                version: item?.updated_at || null,
                title: val("title"),
                description: val("description"),
                category: val("category"),
                kind: kind as "Artículo" | "Directo" | "Vídeo" | "Fotografía",
                bureau,
                project,
                topic: tag || val("topic"),
                body: val("body") || (delegated && kind !== "Artículo" ? item?.content || "" : ""),
                recorded: val("recorded") || null,
                mode,
                asset,
                poster: posterId,
                url: video || live || kind === "Artículo" ? link : "",
                stream: live ? (status as (typeof streamStates)[number]) : null,
                begins: live ? new Date(val("begins")).toISOString() : null,
                ends: live ? new Date(val("ends")).toISOString() : null,
                confirmed: staff ? val("confirmed") === "on" : live && status === "En vivo",
              },
            });
            choose(id);
          },
          mode === "schedule"
            ? "Publicación programada"
            : mode === "direct"
              ? published
                ? "Cambios publicados"
                : "Publicado en DelDeporte"
              : mode === "publish"
                ? "Publicación aprobada"
                : mode === "review"
                  ? "Enviado a revisión"
                  : "Borrador guardado",
        );
      }}
    >
      {staff && (
        <>
          <h2 className="text-2xl font-display">Publicación rápida</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <label>
              Formato
              <select
                value={kind}
                onChange={(e) => {
                  K(e.target.value);
                  M(undefined);
                  clearCover();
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
        </>
      )}
      {video && (
        <div
          className={movie ? "video-drop movie-loaded" : "video-drop"}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            select(e.dataTransfer.files[0]);
          }}
        >
          <label className="creator-file">
            <CloudUpload size={26} />{" "}
            {movie ? (
              <span>
                {movie.name} ·{" "}
                {movie.size < 100000
                  ? Math.ceil(movie.size / 1000) + " kB"
                  : (movie.size / 1000000).toFixed(1).replace(".", ",") + " MB"}{" "}
                · Cambiar
              </span>
            ) : (
              "Seleccionar video"
            )}
            <input
              type="file"
              accept="video/mp4,video/quicktime,.mov,.mp4"
              onChange={(e) => {
                select(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {movie ? (
            <small>Para reanudar, vuelve a elegir este archivo en el mismo navegador.</small>
          ) : (
            <small>
              MP4 o MOV · H.264 recomendado · hasta{" "}
              {limits.bytes === 2000000000 ? "2 GB" : limits.bytes / 1000000 + " MB"} y{" "}
              {limits.seconds / 60} min. Horizontal o vertical. Para reanudar, selecciona el mismo
              archivo en este navegador y repite el envío.
            </small>
          )}
          {movie &&
            (inspection?.file !== movie ? (
              <p role="status">Comprobando el video sin subirlo…</p>
            ) : inspection.error ? (
              <p role="alert">{inspection.error}</p>
            ) : inspection.hevc ? (
              <p role="status">
                Video HEVC. Algunos dispositivos no podrán reproducirlo. Para mayor compatibilidad
                usa MP4 H.264.
              </p>
            ) : null)}
          {hasPlayer && (
            <>
              <video
                ref={player}
                crossOrigin="anonymous"
                preload={preview ? "auto" : "metadata"}
                onTimeUpdate={(e) => {
                  if (!e.currentTarget.seeking) setPosition(e.currentTarget.currentTime);
                }}
                src={preview || item?.preview}
                playsInline
                controls
                className="mx-auto max-h-[55vh] max-w-full"
                onError={() => {
                  V(false);
                  W("Convierte el vídeo a MP4 H.264 para reproducirlo.");
                }}
                onLoadedMetadata={(e) => {
                  const duration = e.currentTarget.duration;
                  setPosition(0);
                  setLengthSeconds(Number.isFinite(duration) ? duration : 0);
                  if (Number.isFinite(duration) && duration > 0 && duration <= limits.seconds)
                    V(true);
                }}
                onLoadedData={(e) => {
                  const el = e.currentTarget;
                  if (!Number.isFinite(el.duration) || el.duration > limits.seconds) {
                    V(false);
                    W("Duración no admitida");
                    return;
                  }
                  V(true);
                  if (!photo && !item?.poster && preview) {
                    const token = choice.current;
                    thumbnail(el)
                      .then((blob) => {
                        if (token === choice.current) F((existing) => existing || blob);
                      })
                      .catch(() => {
                        if (token === choice.current) W("Selecciona una portada manual");
                      });
                  }
                }}
              />
              <div className="frame-panel">
                <strong>
                  Miniatura <small>Opcional</small>
                </strong>
                {ready && (
                  <>
                    <label>
                      <span>Fotograma · {position.toFixed(1).replace(".", ",")} s</span>
                      <input
                        type="range"
                        aria-label="Elegir momento del video"
                        min={0}
                        max={lengthSeconds}
                        step="0.1"
                        value={position}
                        disabled={capturing}
                        onChange={(e) => seekTo(e.currentTarget.valueAsNumber)}
                        style={{
                          width: "100%",
                          padding: 0,
                          accentColor: "var(--green)",
                          height: 44,
                        }}
                      />
                    </label>
                    <small>Desliza la barra y ajusta el momento con − y +.</small>
                    <div className="frame-controls">
                      <button
                        type="button"
                        aria-label="Retroceder una décima de segundo"
                        onClick={() => seekTo(position - 0.1)}
                      >
                        −0,1 s
                      </button>
                      <button
                        type="button"
                        aria-label="Avanzar una décima de segundo"
                        onClick={() => seekTo(position + 0.1)}
                      >
                        +0,1 s
                      </button>
                      <button
                        type="button"
                        className="grow disabled:opacity-50"
                        disabled={capturing}
                        onClick={capture}
                      >
                        {capturing ? "Preparando miniatura…" : "Usar este fotograma"}
                      </button>
                    </div>
                  </>
                )}
                {coverPicker}
              </div>
            </>
          )}
          {movie && (
            <button
              type="button"
              className="remove-video"
              onClick={() => {
                M(undefined);
                clearCover();
                W("");
              }}
            >
              Quitar archivo
            </button>
          )}
        </div>
      )}
      {live && !staff && (
        <div className="live-source">
          {tikLive(d.people[0]?.tiktok) && (
            <button type="button" onClick={() => L(tikLive(d.people[0].tiktok))}>
              <Radio size={18} />
              Usar mi TikTok LIVE
            </button>
          )}
          {d.people[0]?.youtube && (
            <a href={d.people[0].youtube} target="_blank" rel="noreferrer">
              Abrir mi canal de YouTube
            </a>
          )}
          <p>
            Publica cuando estés transmitiendo. El indicador de directo se ocultará al vencer el
            horario.
          </p>
        </div>
      )}
      {(video || live) && !movie && !item?.asset && (
        <label>
          {live
            ? "Enlace de YouTube Live o TikTok LIVE"
            : "O pega un enlace de YouTube, TikTok o Instagram"}
          <input
            type="url"
            placeholder="https://…"
            value={link}
            onChange={(e) => L(e.target.value.trim())}
          />
          {social(link)?.name}
        </label>
      )}
      {social(link) && (
        <details>
          <summary>Ver enlace original</summary>
          <VideoEmbed url={link} dispatch />
        </details>
      )}
      {warning && <p role="alert">{warning}</p>}
      {kind === "Fotografía" && (
        <>
          {" "}
          <label className="creator-file">
            <ImagePlus size={22} />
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
          {delegated && (
            <div className="my-3">
              <label>
                Galería · hasta 11 fotos además de la portada
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  disabled={capturing}
                  onChange={(e) => {
                    void addPhotos(Array.from(e.target.files || []));
                    e.target.value = "";
                  }}
                />
              </label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {gallery.map((entry, index) => (
                  <GalleryTile
                    key={entry.id || index}
                    entry={entry}
                    remove={() => setGallery((list) => list.filter((x) => x !== entry))}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}
      <label>
        Título (opcional)
        <input
          name="title"
          maxLength={220}
          defaultValue={item?.title || initial?.title}
          placeholder="Escribe un título"
        />
      </label>
      <label>
        Descripción breve (opcional)
        <textarea
          name="description"
          maxLength={500}
          defaultValue={item?.excerpt || initial?.description}
          rows={3}
          placeholder="¿Qué está pasando?"
        />
      </label>
      {kind === "Artículo" && (
        <label>
          Texto (opcional)
          <textarea name="body" rows={7} defaultValue={item?.content} />
        </label>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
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
        {(staff || delegated || projects.length > 1) && (
          <label>
            Proyecto
            <select value={project} onChange={(e) => P(e.target.value)}>
              {(staff || delegated) && <option value="">Sin proyecto</option>}
              {projects.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {kind !== "Fotografía" && !hasPlayer && (
          <details className="creator-cover" open={!!poster}>
            <summary>Portada opcional</summary>
            {coverPicker}
            {video && ["YouTube", "TikTok", "Instagram"].includes(social(link)?.name ?? "") && !poster && !item?.poster && (
              <p className="text-sm text-muted-foreground">
                {social(link)?.name === "Instagram"
                  ? "Recomendamos subir una portada del Reel. Sin ella se mostrará el reproductor original."
                  : "Si no eliges una portada, se intentará guardar la miniatura original de la plataforma. Si no está disponible, se mostrará el reproductor del vídeo."}
              </p>
            )}
          </details>
        )}
        {!live && (
          <details className="creator-more" open={initial?.section ? true : undefined}>
            <summary>Más opciones</summary>
            {kind === "Artículo" && (
              <label>
                Enlace de video opcional
                <input
                  type="url"
                  value={link}
                  onChange={(e) => L(e.target.value.trim())}
                  placeholder="https://"
                />
              </label>
            )}
            {!tag && (
              <label>
                Cobertura
                <select
                  key={project}
                  name="topic"
                  defaultValue={item?.topic || initial?.section || ""}
                >
                  <option value="">General</option>
                  {delegated && kind === "Artículo" && (
                    <>
                      <option>Reportaje</option>
                      <option>Entrevista</option>
                    </>
                  )}
                  {projects
                    .find((p) => p.slug === project)
                    ?.topics?.split(",")
                    .map((t) => (
                      <option key={t}>{t.trim()}</option>
                    ))}
                </select>
              </label>
            )}{" "}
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
          </details>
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
              Estado del directo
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
      {progress === 0 && <p role="status">Iniciando la transferencia…</p>}
      {progress === -1 && <p role="status">Comprobando archivo para reanudar…</p>}
      {progress > 0 && (
        <>
          <span role="status">
            {progress === 99
              ? "Verificando vídeo…"
              : progress + " %" + (movie && progress < 99 ? " · Mantén esta pestaña abierta" : "")}
          </span>
          <progress className="w-full" aria-label="Carga" value={progress} max="100" />
        </>
      )}
      {delegated && (
        <section className="mt-5 grid gap-3 rounded-xl border p-4">
          <p className="text-sm">
            Firma pública · <strong>{item?.signature || d.people[0].name}</strong> ·{" "}
            {d.people[0].city}, {d.people[0].country}
          </p>
          <label className="flex gap-2 items-start consent-row">
            <input type="checkbox" required name="authorized" style={{ width: "auto" }} />
            Confirmo que el material es del corresponsal o que tengo autorización para publicarlo en
            su nombre.
          </label>
          {!published && isPublic && (
            <label>
              Programar en hora local ({Intl.DateTimeFormat().resolvedOptions().timeZone})
              <input type="datetime-local" value={plan} onChange={(e) => setPlan(e.target.value)} />
            </label>
          )}
        </section>
      )}
      <fieldset
        disabled={
          !!(
            video &&
            movie &&
            (inspection?.file !== movie || inspection.error || !ready || capturing)
          )
        }
        className={"min-w-0 flex gap-2 flex-wrap creator-save" + (movie ? " movie-actions" : "")}
      >
        {(delegated ? !published : !item || item.status === "draft") && (
          <button value="draft">
            {item?.status === "scheduled" ? "Volver a borrador" : "Guardar borrador"}
          </button>
        )}
        {delegated && isPublic && !published && <button value="schedule">Programar</button>}
        {staff ? (
          <button value="review">Enviar a revisión</button>
        ) : isPublic ? (
          <button value={delegated ? "publish" : "direct"}>
            {published ? "Publicar cambios" : "Publicar ahora"}
          </button>
        ) : (
          <p>Perfil o proyecto privado. Tus borradores no se mostrarán en el portal.</p>
        )}
        {staff && <button value="publish">Aprobar y publicar</button>}
      </fieldset>
    </form>
  );
}
export function StreamControl({ item, run }: { item: Item; run: Run }) {
  return (
    <div className="flex gap-2 flex-wrap">
      {([...streamStates, "Ampliar"] as const).map((state) => (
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
          {state === "Cancelada" ? "Suspender" : state === "Ampliar" ? "Ampliar 30 min" : state}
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

function GalleryTile({
  entry,
  remove,
}: {
  entry: { url?: string; blob?: Blob };
  remove: () => void;
}) {
  const preview = usePreview(entry.blob);
  return (
    <div>
      <img
        className="aspect-square w-full object-cover rounded"
        src={entry.url || preview || undefined}
        alt="Foto de galería"
      />
      <button type="button" onClick={remove}>
        Quitar
      </button>
    </div>
  );
}
