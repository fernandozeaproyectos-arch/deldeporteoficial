// Social Media Studio: carga masiva de vídeos y programación automática en el
// Instagram y el TikTok de DelDeporte. Administración y edición gestionan todo;
// cada corresponsal programa y gestiona solo sus propios vídeos.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Film,
  Hash,
  Loader2,
  Pause,
  Pencil,
  Play,
  Send,
  Trash2,
  Upload,
  X,
  Zap,
} from "lucide-react";
import { fingerprint, transfer } from "@/lib/resumable";
import { localDay, localTime, slots, titleFromFile, withHashtags, zonedToUtc } from "@/lib/social/studio";
import {
  studioAction,
  studioBatches,
  studioDuplicates,
  studioPreview,
  studioSchedule,
  studioUploadGrant,
  studioWho,
} from "@/lib/social-studio.functions";

export const Route = createFileRoute("/_authenticated/studio")({
  head: () => ({
    meta: [
      { title: "Social Media Studio · DelDeporte" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: Studio,
});

type Privacy = "PUBLIC_TO_EVERYONE" | "MUTUAL_FOLLOW_FRIENDS" | "FOLLOWER_OF_CREATOR" | "SELF_ONLY";
type Item = {
  key: string;
  file: File;
  name: string;
  size: number;
  preview: string;
  title: string;
  caption: string;
  ttCaption: string | null;
  progress: number;
  path: string | null;
  hash: string | null;
  duration: number | null;
  error: string | null;
  duplicate: string | null;
};
type Batch = Awaited<ReturnType<typeof studioBatches>>[number];
type Post = Batch["posts"][number];

const ZONES = [
  ["Europe/Madrid", "Madrid"],
  ["America/Mexico_City", "Ciudad de México"],
  ["America/Bogota", "Bogotá"],
  ["America/Argentina/Buenos_Aires", "Buenos Aires"],
  ["America/New_York", "Nueva York"],
  ["UTC", "UTC"],
] as const;
const DEFAULT_TIMES = ["13:00", "20:00", "09:00", "17:00", "22:00", "11:00", "15:00", "19:00"];
const today = () => new Date().toISOString().slice(0, 10);
const mb = (n: number) => (n / 1048576).toFixed(n > 104857600 ? 0 : 1) + " MB";
const fmt = (iso: string | number, tz: string) =>
  new Intl.DateTimeFormat("es-ES", {
    timeZone: tz,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
const STATUS: Record<string, [string, string]> = {
  scheduled: ["Programado", "bg-secondary text-foreground"],
  publishing: ["Publicando", "bg-amber-100 text-amber-900"],
  processing: ["Procesando", "bg-amber-100 text-amber-900"],
  published: ["Publicado", "bg-green-100 text-green-800"],
  failed: ["Error", "bg-red-100 text-red-800"],
  cancelled: ["Cancelado", "bg-secondary text-muted-foreground line-through"],
};

function Studio() {
  const whoFn = useServerFn(studioWho);
  const who = useQuery({ queryKey: ["studio-who"], queryFn: () => whoFn(), retry: false });
  const [tab, setTab] = useState<"upload" | "calendar">("upload");
  if (who.isLoading)
    return (
      <Center>
        <Loader2 className="h-6 w-6 animate-spin" />
      </Center>
    );
  if (who.error)
    return (
      <Center>
        <p className="max-w-md text-center text-sm text-muted-foreground">
          {String((who.error as Error).message).includes("Forbidden")
            ? "El Studio es para administración, edición y corresponsales con perfil vinculado a su cuenta."
            : (who.error as Error).message}
        </p>
      </Center>
    );
  const w = who.data!;
  return (
    <main className="mx-auto w-full max-w-6xl px-3 py-6 sm:px-6">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">DelDeporte</p>
          <h1 className="font-display text-3xl uppercase leading-none sm:text-4xl">
            Social Media Studio
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {w.full
              ? "Publica al momento o sube decenas de vídeos y el sistema los programa solo en Instagram y TikTok."
              : "Sube tus vídeos y publícalos al momento o prográmalos en las redes de DelDeporte. Quedan asignados a tu perfil."}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/estadisticas-redes"
            className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold hover:bg-secondary"
          >
            <BarChart3 className="h-4 w-4" /> Estadísticas
          </Link>
        </div>
      </header>
      <div className="mb-4 inline-flex rounded-lg bg-secondary p-1 text-sm font-semibold">
        {(["upload", "calendar"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={
              "rounded-md px-4 py-2 " +
              (tab === t ? "bg-background shadow" : "text-muted-foreground")
            }
          >
            {t === "upload" ? "Carga masiva" : "Calendario y cola"}
          </button>
        ))}
      </div>
      {tab === "upload" ? (
        <Uploader who={w} onDone={() => setTab("calendar")} />
      ) : (
        <Calendar who={w} />
      )}
    </main>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-[50vh] items-center justify-center p-6">{children}</div>;
}

// ── Carga masiva ─────────────────────────────────────────────────────────────

function Uploader({
  who,
  onDone,
}: {
  who: Awaited<ReturnType<typeof studioWho>>;
  onDone: () => void;
}) {
  const grantFn = useServerFn(studioUploadGrant);
  const dupFn = useServerFn(studioDuplicates);
  const scheduleFn = useServerFn(studioSchedule);
  const batchesFn = useServerFn(studioBatches);
  const qc = useQueryClient();
  const batches = useQuery({ queryKey: ["studio-batches"], queryFn: () => batchesFn() });
  const [items, setItems] = useState<Item[]>([]);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [bureau, setBureau] = useState<string>(who.bureau ?? "");
  const [ig, setIg] = useState(true);
  const [igStory, setIgStory] = useState(true);
  const [tt, setTt] = useState(true);
  const [privacy, setPrivacy] = useState<Privacy | "">("");
  const [ttComments, setTtComments] = useState(true);
  const [startDate, setStartDate] = useState(today());
  const [perDay, setPerDay] = useState(1);
  const [times, setTimes] = useState<string[]>(DEFAULT_TIMES.slice(0, 1));
  const [timeZone, setTimeZone] = useState("Europe/Madrid");
  const [mode, setMode] = useState<"new" | "append" | "insert">("new");
  const [batchId, setBatchId] = useState("");
  const [insertDay, setInsertDay] = useState(today());
  const [tags, setTags] = useState("#DelDeporte #RealMadrid #ElKelbys");
  const [sending, setSending] = useState(false);
  const [when, setWhen] = useState<"schedule" | "now">("schedule");
  const now = when === "now";

  const patch = (key: string, p: Partial<Item>) =>
    setItems((l) => l.map((i) => (i.key === key ? { ...i, ...p } : i)));

  function add(files: FileList | File[] | null) {
    for (const file of Array.from(files ?? [])) {
      const ext = (file.name.split(".").pop() ?? "").toLowerCase();
      if (!["mp4", "mov"].includes(ext)) {
        toast.error(`${file.name}: solo vídeos MP4 o MOV`);
        continue;
      }
      if (items.some((i) => i.name === file.name && i.size === file.size)) {
        toast.warning(`${file.name} ya está en la lista`);
        continue;
      }
      const key = crypto.randomUUID();
      const preview = URL.createObjectURL(file);
      const title = titleFromFile(file.name);
      setItems((l) => [
        ...l,
        {
          key,
          file,
          name: file.name,
          size: file.size,
          preview,
          title,
          caption: title,
          ttCaption: null,
          progress: 0,
          path: null,
          hash: null,
          duration: null,
          error: null,
          duplicate: null,
        },
      ]);
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () => patch(key, { duration: Math.round(v.duration) });
      v.src = preview;
      // Huella del archivo para detectar duplicados ya programados o publicados.
      fingerprint(file)
        .then(async (hash) => {
          patch(key, { hash });
          const d = await dupFn({ data: { hashes: [hash] } }).catch(() => []);
          if (d.length)
            patch(key, {
              duplicate: `Ya está en la cola (${d.map((x) => `${x.platform} · ${STATUS[x.status]?.[0] ?? x.status}`).join(", ")})`,
            });
        })
        .catch(() => null);
      let path: string | undefined;
      const st: { id: string; url?: string } = { id: key };
      transfer(
        file,
        st,
        async () => {
          const g = await grantFn({ data: { size: file.size, ext: ext as "mp4" | "mov", path } });
          path = g.path;
          return g;
        },
        () => {},
        (n) => patch(key, { progress: n }),
        { bucket: "social-media", type: ext === "mov" ? "video/quicktime" : "video/mp4" },
      )
        .then(() => patch(key, { progress: 100, path: path! }))
        .catch((e) => patch(key, { error: (e as Error).message }));
    }
  }

  function move(i: number, d: -1 | 1) {
    setItems((l) => {
      const j = i + d;
      if (j < 0 || j >= l.length) return l;
      const n = [...l];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  }

  const usedTimes = times.slice(0, perDay);
  const plan = { startDate, perDay, times: usedTimes, timeZone };
  const chosen = batches.data?.find((b) => b.id === batchId);
  const preview = useMemo(() => {
    if (!items.length) return { dates: [] as number[], error: null as string | null };
    try {
      if (mode === "append" && chosen) {
        const last = Math.max(...chosen.posts.map((p) => Date.parse(p.scheduled_at)), 0);
        return {
          dates: slots({ ...plan, startDate: chosen.start_date }, items.length, {
            after: last,
            now: Date.now(),
          }),
          error: null,
        };
      }
      const start = mode === "insert" ? insertDay : startDate;
      return {
        dates: slots({ ...plan, startDate: start }, items.length, { now: Date.now() }),
        error: null,
      };
    } catch (e) {
      return { dates: [], error: (e as Error).message };
    }
  }, [items.length, mode, chosen, insertDay, startDate, perDay, usedTimes.join(), timeZone]);

  const uploading = items.some((i) => !i.path && !i.error);
  const problems: string[] = [];
  if (!items.length) problems.push("Añade vídeos");
  if (uploading) problems.push("Espera a que terminen las subidas");
  if (items.some((i) => i.error)) problems.push("Quita los vídeos con error de subida");
  if (!ig && !tt) problems.push("Elige al menos una red");
  if (tt && !privacy) problems.push("Elige quién puede ver los vídeos en TikTok");
  if (now) {
    if (items.length > 10) problems.push("Para publicar al momento sube como máximo 10 vídeos a la vez");
  } else {
    if (mode !== "new" && !batchId) problems.push("Elige la programación a la que añadir");
    if (mode === "new" && !name.trim()) problems.push("Ponle nombre a la programación");
    if (preview.error) problems.push(preview.error);
  }

  async function submit() {
    setSending(true);
    try {
      const targets = [
        ...(ig ? [{ kind: "reel", options: { shareToFeed: true } }] : []),
        ...(ig && igStory ? [{ kind: "story", options: {} }] : []),
        ...(tt
          ? [
              {
                kind: "tiktok_video",
                options: {
                  mode: "direct",
                  privacy,
                  allowComment: ttComments,
                  allowDuet: false,
                  allowStitch: false,
                },
              },
            ]
          : []),
      ];
      const tagList = tags.split(/[\s,]+/).filter(Boolean);
      const r = await scheduleFn({
        data: {
          batchId: now || mode === "new" ? undefined : batchId,
          name: now
            ? name.trim() || `Publicación inmediata ${new Date().toLocaleDateString("es-ES")}`
            : mode === "new"
              ? name.trim()
              : (chosen?.name ?? (name.trim() || "Programación")),
          immediate: now || undefined,
          bureau: who.full ? bureau || null : who.bureau,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- validado por zod en el servidor
          targets: targets as any,
          startDate:
            mode === "append" && chosen
              ? chosen.start_date
              : mode === "insert"
                ? insertDay
                : startDate,
          perDay,
          times: usedTimes,
          timeZone,
          mode: mode === "insert" ? "insert" : "append",
          insertFrom:
            mode === "insert"
              ? new Date(zonedToUtc(insertDay, "00:00", timeZone)).toISOString()
              : undefined,
          items: items.map((i) => ({
            media: { bucket: "social-media" as const, path: i.path!, type: "video" as const },
            caption: withHashtags(i.caption, tagList),
            title: i.title || undefined,
            hash: i.hash ?? undefined,
            duration: i.duration ?? undefined,
            captions:
              i.ttCaption != null ? { tiktok: withHashtags(i.ttCaption, tagList) } : undefined,
          })),
        },
      });
      if (now)
        toast.success(
          `${r.created} ${r.created === 1 ? "vídeo enviado" : "vídeos enviados"} a publicar ahora. En unos minutos estarán en las redes; el estado se ve en «Calendario y cola».${r.storiesSkipped ? ` ${r.storiesSkipped} solo como reel (duran más de 60 s).` : ""}`,
        );
      else toast.success(
        `${r.created} vídeos programados: del ${fmt(r.first, timeZone)} al ${fmt(r.last, timeZone)}${r.moved ? ` · ${r.moved} reprogramados` : ""}${r.storiesSkipped ? ` · ${r.storiesSkipped} solo como reel (duran más de 60 s)` : ""}`,
      );
      setItems([]);
      qc.invalidateQueries({ queryKey: ["studio-batches"] });
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
      <section className="min-w-0 space-y-3">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            add(e.dataTransfer.files);
          }}
          onClick={() => input.current?.click()}
          className={
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-8 text-center transition " +
            (drag ? "border-primary bg-primary/5" : "border-border hover:border-primary/60")
          }
        >
          <Upload className="h-8 w-8 text-primary" />
          <p className="font-semibold">Arrastra aquí decenas de vídeos o pulsa para elegirlos</p>
          <p className="text-xs text-muted-foreground">
            MP4 o MOV · hasta 2 GB cada uno · las subidas se reanudan si se corta la conexión
          </p>
          <input
            ref={input}
            type="file"
            accept="video/mp4,video/quicktime,.mp4,.mov"
            multiple
            hidden
            onChange={(e) => (add(e.target.files), (e.target.value = ""))}
          />
        </div>

        {items.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-semibold">
              {items.length} vídeos · {items.filter((i) => i.path).length} subidos
            </span>
            <button
              className="text-muted-foreground hover:text-foreground"
              onClick={() => setItems([])}
            >
              Vaciar lista
            </button>
          </div>
        )}

        <ol className="space-y-2">
          {items.map((it, i) => (
            <li key={it.key} className="rounded-xl border bg-card p-3">
              <div className="flex gap-3">
                <div className="flex flex-col items-center gap-1">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {i + 1}
                  </span>
                  <button
                    aria-label="Subir"
                    onClick={() => move(i, -1)}
                    className="rounded p-1 hover:bg-secondary disabled:opacity-30"
                    disabled={!i}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    aria-label="Bajar"
                    onClick={() => move(i, 1)}
                    className="rounded p-1 hover:bg-secondary disabled:opacity-30"
                    disabled={i === items.length - 1}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>
                <video
                  src={it.preview}
                  className="h-32 w-[72px] shrink-0 rounded-md bg-black object-cover"
                  muted
                  playsInline
                  preload="metadata"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <input
                      value={it.title}
                      onChange={(e) => patch(it.key, { title: e.target.value })}
                      placeholder="Título interno"
                      className="w-full rounded border bg-background px-2 py-1 text-sm font-semibold"
                    />
                    <button
                      aria-label="Quitar"
                      onClick={() => setItems((l) => l.filter((x) => x.key !== it.key))}
                      className="rounded p-1 hover:bg-secondary"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <textarea
                    value={it.caption}
                    onChange={(e) => patch(it.key, { caption: e.target.value })}
                    rows={2}
                    maxLength={2200}
                    placeholder="Texto de la publicación"
                    className="w-full rounded border bg-background px-2 py-1 text-sm"
                  />
                  {it.ttCaption != null ? (
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground">
                        Texto solo para TikTok
                      </label>
                      <textarea
                        value={it.ttCaption}
                        onChange={(e) => patch(it.key, { ttCaption: e.target.value })}
                        rows={2}
                        maxLength={2200}
                        className="w-full rounded border bg-background px-2 py-1 text-sm"
                      />
                    </div>
                  ) : (
                    tt && (
                      <button
                        className="text-xs font-semibold text-primary"
                        onClick={() => patch(it.key, { ttCaption: it.caption })}
                      >
                        Personalizar texto para TikTok
                      </button>
                    )
                  )}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>{mb(it.size)}</span>
                    {it.duration != null && <span>· {it.duration} s</span>}
                    {now ? (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">
                        <Zap className="h-3 w-3" /> Sale al momento
                      </span>
                    ) : (
                      preview.dates[i] && (
                        <span className="inline-flex items-center gap-1 rounded bg-secondary px-1.5 py-0.5 font-semibold text-foreground">
                          <Clock className="h-3 w-3" /> {fmt(preview.dates[i], timeZone)}
                        </span>
                      )
                    )}
                    {it.duration != null && it.duration > 900 && (
                      <span className="text-red-700">Instagram admite reels de hasta 15 min</span>
                    )}
                  </div>
                  {it.error ? (
                    <p className="text-xs font-semibold text-red-700">
                      Error de subida: {it.error}
                    </p>
                  ) : (
                    <div className="h-1.5 overflow-hidden rounded bg-secondary">
                      <div
                        className={
                          "h-full transition-all " + (it.path ? "bg-green-600" : "bg-primary")
                        }
                        style={{ width: `${it.progress}%` }}
                      />
                    </div>
                  )}
                  {it.duplicate && (
                    <p className="flex items-center gap-1 text-xs font-semibold text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5" /> Posible duplicado: {it.duplicate}
                    </p>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
        <Panel title="Cuándo">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-secondary p-1 text-sm font-semibold">
            {(
              [
                ["schedule", "Programar"],
                ["now", "Publicar ahora"],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                onClick={() => setWhen(k)}
                className={
                  "inline-flex items-center justify-center gap-1 rounded-md px-2 py-1.5 " +
                  (when === k ? "bg-background shadow" : "text-muted-foreground")
                }
              >
                {k === "now" ? <Zap className="h-4 w-4" /> : <CalendarDays className="h-4 w-4" />} {l}
              </button>
            ))}
          </div>
          {now && (
            <p className="rounded-md bg-amber-100 p-2 text-xs text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">
              Los vídeos salen <b>en cuanto termines</b>, en las redes que marques abajo (reel e historia de
              Instagram, TikTok). Máximo 10 a la vez.
            </p>
          )}
          {now && who.full && (
            <Field label="Corresponsal">
              <select value={bureau} onChange={(e) => setBureau(e.target.value)} className="inp">
                <option value="">Sin corresponsal (DelDeporte)</option>
                {who.bureaus.map((b) => (
                  <option key={b.slug} value={b.slug}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </Panel>

        {!now && (
        <Panel title="Programación">
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-secondary p-1 text-xs font-semibold">
            {(
              [
                ["new", "Nueva"],
                ["append", "Añadir al final"],
                ["insert", "Insertar en fecha"],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                onClick={() => setMode(k)}
                className={
                  "rounded-md px-2 py-1.5 " +
                  (mode === k ? "bg-background shadow" : "text-muted-foreground")
                }
              >
                {l}
              </button>
            ))}
          </div>
          {mode === "new" ? (
            <Field label="Nombre">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej.: Valdebebas enero"
                className="inp"
              />
            </Field>
          ) : (
            <Field label="Programación existente">
              <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className="inp">
                <option value="">Elige…</option>
                {batches.data?.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({new Set(b.posts.map((p) => p.group_id)).size} vídeos)
                  </option>
                ))}
              </select>
            </Field>
          )}
          {who.full && (
            <Field label="Corresponsal">
              <select value={bureau} onChange={(e) => setBureau(e.target.value)} className="inp">
                <option value="">Sin corresponsal (DelDeporte)</option>
                {who.bureaus.map((b) => (
                  <option key={b.slug} value={b.slug}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {mode === "insert" ? (
            <Field label="Insertar a partir del día">
              <input
                type="date"
                value={insertDay}
                min={today()}
                onChange={(e) => setInsertDay(e.target.value)}
                className="inp"
              />
            </Field>
          ) : mode === "new" ? (
            <Field label="Fecha inicial">
              <input
                type="date"
                value={startDate}
                min={today()}
                onChange={(e) => setStartDate(e.target.value)}
                className="inp"
              />
            </Field>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <Field label="Vídeos por día">
              <input
                type="number"
                min={1}
                max={8}
                value={perDay}
                onChange={(e) => {
                  const n = Math.max(1, Math.min(8, Number(e.target.value) || 1));
                  setPerDay(n);
                  setTimes((t) =>
                    [...t, ...DEFAULT_TIMES.filter((x) => !t.includes(x))].slice(
                      0,
                      Math.max(n, t.length),
                    ),
                  );
                }}
                className="inp"
              />
            </Field>
            <Field label="Zona horaria">
              <select
                value={timeZone}
                onChange={(e) => setTimeZone(e.target.value)}
                className="inp"
              >
                {ZONES.map(([z, l]) => (
                  <option key={z} value={z}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Horarios">
            <div className="flex flex-wrap gap-2">
              {usedTimes.map((t, i) => (
                <input
                  key={i}
                  type="time"
                  value={t}
                  onChange={(e) => setTimes((l) => l.map((x, j) => (j === i ? e.target.value : x)))}
                  className="inp w-[110px]"
                />
              ))}
            </div>
          </Field>
          {items.length > 0 && preview.dates.length > 0 && (
            <p className="rounded-md bg-primary/10 p-2 text-xs">
              <b>{items.length} vídeos</b> del <b>{fmt(preview.dates[0], timeZone)}</b> al{" "}
              <b>{fmt(preview.dates[preview.dates.length - 1], timeZone)}</b>
              {mode === "insert" &&
                " · los vídeos ya programados desde ese día se desplazan automáticamente"}
            </p>
          )}
        </Panel>
        )}

        <Panel title="Redes">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={ig} onChange={(e) => setIg(e.target.checked)} />{" "}
            Instagram · Reel
          </label>
          {ig && (
            <label className="ml-6 flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={igStory} onChange={(e) => setIgStory(e.target.checked)} />
              <span>
                <b>También en historias de Instagram</b>
                <span className="block text-xs text-muted-foreground">
                  Mismo vídeo y misma hora que el reel. Los vídeos de más de 60 s solo salen como reel, porque Instagram no los admite en historias.
                </span>
              </span>
            </label>
          )}
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={tt} onChange={(e) => setTt(e.target.checked)} /> TikTok
            · Vídeo
          </label>
          {tt && (
            <div className="space-y-2 rounded-md border p-2">
              <Field label="Quién puede verlos en TikTok">
                <select
                  value={privacy}
                  onChange={(e) => setPrivacy(e.target.value as Privacy)}
                  className="inp"
                >
                  <option value="">Elige…</option>
                  <option value="PUBLIC_TO_EVERYONE">Todo el mundo</option>
                  <option value="FOLLOWER_OF_CREATOR">Seguidores</option>
                  <option value="MUTUAL_FOLLOW_FRIENDS">Amigos</option>
                  <option value="SELF_ONLY">Solo yo</option>
                </select>
              </Field>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={ttComments}
                  onChange={(e) => setTtComments(e.target.checked)}
                />{" "}
                Permitir comentarios
              </label>
              <p className="text-[11px] text-muted-foreground">
                Mientras TikTok no apruebe la app, lo publicado sale como «Solo yo».
              </p>
            </div>
          )}
        </Panel>

        <Panel title="Texto y hashtags">
          <p className="text-xs text-muted-foreground">
            Cada reel de Instagram menciona a <b>@elkelbys</b> y le envía la invitación de colaboración automáticamente.
          </p>
          <Field label="Hashtags para todos los vídeos">
            <input value={tags} onChange={(e) => setTags(e.target.value)} className="inp" />
          </Field>
          <button
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary"
            onClick={() =>
              setItems((l) =>
                l.map((i) => ({
                  ...i,
                  caption: i.caption.trim()
                    ? i.caption
                    : `${i.title} 🎥 Desde Madrid con EL KELBYS para DelDeporte`,
                })),
              )
            }
          >
            <Hash className="h-3.5 w-3.5" /> Rellenar textos vacíos con una plantilla
          </button>
          <p className="text-[11px] text-muted-foreground">
            La generación de textos con IA no está activa: necesita un servicio de IA que requiere
            tu autorización.
          </p>
        </Panel>

        {problems.length > 0 && (
          <ul className="space-y-1 text-xs text-muted-foreground">
            {problems.map((p) => (
              <li key={p}>• {p}</li>
            ))}
          </ul>
        )}
        <button
          disabled={!!problems.length || sending}
          onClick={submit}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 font-bold text-primary-foreground disabled:opacity-50"
        >
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : now ? (
            <Zap className="h-4 w-4" />
          ) : (
            <CalendarDays className="h-4 w-4" />
          )}{" "}
          {now ? `Publicar ahora ${items.length || ""}` : `Programar ${items.length || ""}`}{" "}
          {items.length === 1 ? "vídeo" : "vídeos"}
        </button>
      </aside>
      <style>{`.inp{width:100%;border:1px solid hsl(var(--border));border-radius:.375rem;background:hsl(var(--background));padding:.4rem .5rem;font-size:.875rem}`}</style>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border bg-card p-4">
      <h2 className="font-display text-lg uppercase leading-none">{title}</h2>
      {children}
    </section>
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

// ── Calendario y cola ────────────────────────────────────────────────────────

type Group = { id: string; at: string; title: string; caption: string; posts: Post[] };

function groupsOf(b: Batch): Group[] {
  const m = new Map<string, Group>();
  for (const p of b.posts) {
    const id = p.group_id ?? p.id;
    if (!m.has(id))
      m.set(id, { id, at: p.scheduled_at, title: p.title ?? "", caption: p.caption, posts: [] });
    m.get(id)!.posts.push(p);
  }
  return [...m.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

function Calendar({ who }: { who: Awaited<ReturnType<typeof studioWho>> }) {
  const batchesFn = useServerFn(studioBatches);
  const actionFn = useServerFn(studioAction);
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["studio-batches"],
    queryFn: () => batchesFn(),
    refetchInterval: 30_000,
  });
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [bulkTags, setBulkTags] = useState("");
  const [view, setView] = useState<"list" | "month">("list");
  const [editing, setEditing] = useState<{ id: string; day: string; time: string } | null>(null);
  const [editVideo, setEditVideo] = useState<string | null>(null);

  async function act(data: NonNullable<Parameters<typeof actionFn>[0]>["data"], ok: string) {
    try {
      await actionFn({ data });
      toast.success(ok);
      qc.invalidateQueries({ queryKey: ["studio-batches"] });
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  if (q.isLoading)
    return (
      <Center>
        <Loader2 className="h-6 w-6 animate-spin" />
      </Center>
    );
  if (q.error)
    return (
      <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">{(q.error as Error).message}</p>
    );
  if (!q.data?.length)
    return (
      <p className="rounded-xl border p-6 text-center text-sm text-muted-foreground">
        Aún no hay programaciones. Sube vídeos en «Carga masiva».
      </p>
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg bg-secondary p-1 text-xs font-semibold">
          {(["list", "month"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={
                "rounded-md px-3 py-1.5 " +
                (view === v ? "bg-background shadow" : "text-muted-foreground")
              }
            >
              {v === "list" ? "Lista" : "Mes"}
            </button>
          ))}
        </div>
        {sel.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-2 text-sm">
            <b>{sel.size} seleccionados</b>
            <input
              value={bulkTags}
              onChange={(e) => setBulkTags(e.target.value)}
              placeholder="#hashtags a añadir"
              className="rounded border px-2 py-1 text-sm"
            />
            <button
              className="rounded bg-primary px-2 py-1 font-semibold text-primary-foreground"
              onClick={() =>
                act(
                  {
                    action: "edit",
                    groupIds: [...sel],
                    appendHashtags: bulkTags.split(/[\s,]+/).filter(Boolean),
                  },
                  "Hashtags añadidos",
                )
              }
            >
              Añadir
            </button>
            <button
              className="rounded border px-2 py-1 font-semibold text-red-700"
              onClick={() =>
                confirm("¿Cancelar los vídeos seleccionados? No se publicarán.") &&
                act({ action: "cancel", groupIds: [...sel] }, "Cancelados").then(() =>
                  setSel(new Set()),
                )
              }
            >
              Cancelar
            </button>
            <button onClick={() => setSel(new Set())}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
      {q.data.map((b) => {
        const groups = groupsOf(b);
        const pending = groups.filter((g) => g.posts.some((p) => p.status === "scheduled"));
        const done = groups.filter((g) => g.posts.every((p) => p.status === "published"));
        const failed = groups.filter((g) => g.posts.some((p) => p.status === "failed"));
        return (
          <section key={b.id} className="rounded-xl border bg-card">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
              <div>
                <h2 className="font-display text-xl uppercase leading-none">{b.name}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {groups.length} vídeos · {done.length} publicados · {pending.length} pendientes
                  {failed.length ? ` · ${failed.length} con error` : ""} · {b.per_day}/día a las{" "}
                  {b.times.slice(0, b.per_day).join(", ")} ({b.time_zone})
                  {b.bureau && ` · ${b.bureau}`}
                </p>
              </div>
              {b.posts.some((p) => p.platform === "instagram" && p.kind === "reel" && p.status === "scheduled" && !b.posts.some((x) => x.kind === "story" && x.group_id === p.group_id)) && (
                <button
                  onClick={async () => {
                    try {
                      const r = (await actionFn({ data: { action: "addStories", batchId: b.id } })) as { added?: number; tooLong?: number };
                      toast.success(`${r.added ?? 0} historias añadidas${r.tooLong ? ` · ${r.tooLong} vídeos de más de 60 s quedan solo como reel` : ""}`);
                      qc.invalidateQueries({ queryKey: ["studio-batches"] });
                    } catch (e) {
                      toast.error((e as Error).message);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-sm font-semibold"
                  title="Programa también en historias los reels pendientes de esta programación, a la misma hora"
                >
                  + Historias
                </button>
              )}
              <button
                onClick={() =>
                  act(
                    { action: "pause", batchId: b.id, paused: !b.paused },
                    b.paused ? "Programación reanudada" : "Programación en pausa",
                  )
                }
                className={
                  "inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-semibold " +
                  (b.paused ? "bg-amber-100 text-amber-900" : "border")
                }
              >
                {b.paused ? (
                  <>
                    <Play className="h-4 w-4" /> Reanudar
                  </>
                ) : (
                  <>
                    <Pause className="h-4 w-4" /> Pausar
                  </>
                )}
              </button>
            </header>
            {view === "month" ? (
              <Month groups={groups} tz={b.time_zone} />
            ) : (
              <ol className="divide-y">
                {groups.map((g, i) => {
                  const isPending = g.posts.some((p) => p.status === "scheduled");
                  const canMove = g.posts.some((p) => p.status === "scheduled" || p.status === "failed");
                  const isEditing = editing?.id === g.id;
                  const saveDate = () => {
                    if (!editing) return;
                    const at = zonedToUtc(editing.day, editing.time, b.time_zone);
                    if (!Number.isFinite(at) || at < Date.now() - 60_000) {
                      toast.error("Elige una fecha y hora futuras");
                      return;
                    }
                    act(
                      { action: "reschedule", groupId: g.id, scheduledAt: new Date(at).toISOString() },
                      "Reprogramado para " + fmt(at, b.time_zone),
                    ).then(() => setEditing(null));
                  };
                  const idxPending = pending.findIndex((x) => x.id === g.id);
                  const swap = (d: -1 | 1) => {
                    const order = pending.map((x) => x.id);
                    const j = idxPending + d;
                    [order[idxPending], order[j]] = [order[j], order[idxPending]];
                    act({ action: "reorder", batchId: b.id, order }, "Orden actualizado");
                  };
                  return (
                    <li key={g.id} className="flex flex-wrap items-center gap-3 p-3">
                      {isPending && (
                        <input
                          type="checkbox"
                          checked={sel.has(g.id)}
                          onChange={(e) =>
                            setSel((s) => {
                              const n = new Set(s);
                              if (e.target.checked) n.add(g.id);
                              else n.delete(g.id);
                              return n;
                            })
                          }
                        />
                      )}
                      <span className="w-6 text-center text-xs font-bold text-muted-foreground">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {g.title || g.caption.slice(0, 80) || "Sin título"}
                        </p>
                        {isEditing ? (
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                            <input
                              type="date"
                              value={editing.day}
                              onChange={(e) => setEditing({ ...editing, day: e.target.value })}
                              className="rounded border bg-background px-2 py-1"
                            />
                            <input
                              type="time"
                              value={editing.time}
                              onChange={(e) => setEditing({ ...editing, time: e.target.value })}
                              className="rounded border bg-background px-2 py-1"
                            />
                            <span className="text-muted-foreground">{b.time_zone}</span>
                            <button
                              onClick={saveDate}
                              className="rounded bg-primary px-2 py-1 font-semibold text-primary-foreground"
                            >
                              Guardar
                            </button>
                            <button onClick={() => setEditing(null)} className="rounded border px-2 py-1">
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground">
                            <Clock className="mr-1 inline h-3 w-3" />
                            {fmt(g.at, b.time_zone)}
                          </p>
                        )}
                        <div className="mt-1 flex flex-wrap gap-1">
                          {g.posts.map((p) => {
                            const [l, cls] = STATUS[p.status] ?? [p.status, ""];
                            return (
                              <span
                                key={p.id}
                                className={
                                  "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold " +
                                  cls
                                }
                                title={p.error ?? undefined}
                              >
                                {p.platform === "instagram" ? (p.kind === "story" ? "IG Historia" : "IG Reel") : "TikTok"} · {l}
                                {p.attempts > 0 &&
                                  p.status !== "published" &&
                                  ` · intento ${p.attempts}`}
                                {p.permalink && (
                                  <a href={p.permalink} target="_blank" rel="noreferrer">
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </span>
                            );
                          })}
                        </div>
                        {g.posts
                          .filter((p) => p.error)
                          .map((p) => (
                            <p key={p.id} className="mt-1 text-xs text-red-700">
                              {p.platform}: {p.error}
                            </p>
                          ))}
                      </div>
                      {isPending && (
                        <button
                          title="Editar título, texto o vídeo"
                          onClick={() => setEditVideo(editVideo === g.id ? null : g.id)}
                          className={
                            "inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-semibold hover:bg-secondary " +
                            (editVideo === g.id ? "bg-secondary" : "")
                          }
                        >
                          <Pencil className="h-4 w-4" /> Editar
                        </button>
                      )}
                      {canMove && !isEditing && (
                        <button
                          title={isPending ? "Reprogramar" : "Reprogramar y reintentar"}
                          onClick={() => {
                            const at = Math.max(Date.parse(g.at), Date.now() + 10 * 60_000);
                            setEditing({ id: g.id, day: localDay(at, b.time_zone), time: localTime(at, b.time_zone) });
                          }}
                          className="inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-semibold hover:bg-secondary"
                        >
                          <CalendarClock className="h-4 w-4" /> {isPending ? "Reprogramar" : "Reintentar"}
                        </button>
                      )}
                      {isPending && (
                        <div className="flex items-center gap-1">
                          <button
                            aria-label="Antes"
                            disabled={idxPending <= 0}
                            onClick={() => swap(-1)}
                            className="rounded p-1.5 hover:bg-secondary disabled:opacity-30"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </button>
                          <button
                            aria-label="Después"
                            disabled={idxPending >= pending.length - 1}
                            onClick={() => swap(1)}
                            className="rounded p-1.5 hover:bg-secondary disabled:opacity-30"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </button>
                          <button
                            title="Publicar ya (prioritaria)"
                            onClick={() =>
                              confirm("¿Publicar este vídeo ahora mismo?") &&
                              act({ action: "now", groupId: g.id }, "Publicando ahora")
                            }
                            className="rounded p-1.5 text-amber-700 hover:bg-secondary"
                          >
                            <Zap className="h-4 w-4" />
                          </button>
                          <button
                            title="Cancelar"
                            onClick={() =>
                              confirm("¿Cancelar este vídeo?") &&
                              act({ action: "cancel", groupIds: [g.id] }, "Cancelado")
                            }
                            className="rounded p-1.5 text-red-700 hover:bg-secondary"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                      {!isPending && g.posts.every((p) => p.status === "published") && (
                        <CheckCircle2 className="h-5 w-5 text-green-600" />
                      )}
                      {isPending && editVideo === g.id && (
                        <VideoEditor
                          group={g}
                          onClose={() => setEditVideo(null)}
                          onSaved={() => {
                            setEditVideo(null);
                            qc.invalidateQueries({ queryKey: ["studio-batches"] });
                          }}
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        );
      })}
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Send className="h-3.5 w-3.5" /> Cada minuto el sistema publica lo que toca. Los fallos
        antes de que la red acepte el vídeo se reintentan solos; una vez aceptado nunca se vuelve a
        crear, para no duplicar. <Film className="h-3.5 w-3.5" />
      </p>
    </div>
  );
}

/** Edita un vídeo programado antes de que salga: título, textos por red y archivo. */
function VideoEditor({ group, onClose, onSaved }: { group: Group; onClose: () => void; onSaved: () => void }) {
  const actionFn = useServerFn(studioAction);
  const grantFn = useServerFn(studioUploadGrant);
  const previewFn = useServerFn(studioPreview);
  const pend = group.posts.filter((p) => p.status === "scheduled");
  const ig = pend.find((p) => p.platform === "instagram" && p.kind !== "story") ?? pend.find((p) => p.platform === "instagram");
  const tt = pend.find((p) => p.platform === "tiktok");
  const current = (pend[0]?.media as { path?: string }[] | undefined)?.[0]?.path ?? null;
  const [title, setTitle] = useState(group.title);
  const [igText, setIgText] = useState(ig?.caption ?? "");
  const [ttText, setTtText] = useState(tt?.caption ?? "");
  const [file, setFile] = useState<{ name: string; preview: string; progress: number; path: string | null; hash: string | null; duration: number | null; error: string | null } | null>(null);
  const [saving, setSaving] = useState(false);
  const cur = useQuery({
    queryKey: ["studio-preview", current],
    queryFn: () => previewFn({ data: { path: current! } }),
    enabled: !!current && !file,
    staleTime: 600_000,
    retry: false,
  });
  const hasStory = pend.some((p) => p.kind === "story");

  function pick(f: File) {
    const ext = f.name.toLowerCase().endsWith(".mov") ? "mov" : "mp4";
    const preview = URL.createObjectURL(f);
    setFile({ name: f.name, preview, progress: 0, path: null, hash: null, duration: null, error: null });
    const up = (x: Partial<NonNullable<typeof file>>) => setFile((o) => (o ? { ...o, ...x } : o));
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => up({ duration: Math.round(v.duration) });
    v.src = preview;
    fingerprint(f).then((hash) => up({ hash })).catch(() => null);
    let path: string | undefined;
    transfer(
      f,
      { id: crypto.randomUUID() },
      async () => {
        const g = await grantFn({ data: { size: f.size, ext, path } });
        path = g.path;
        return g;
      },
      () => {},
      (n) => up({ progress: n }),
      { bucket: "social-media", type: ext === "mov" ? "video/quicktime" : "video/mp4" },
    )
      .then(() => up({ progress: 100, path: path! }))
      .catch((e) => up({ error: (e as Error).message }));
  }

  async function save() {
    if (file && !file.path) {
      toast.error(file.error ? "La subida del vídeo falló: " + file.error : "Espera a que termine de subir el vídeo");
      return;
    }
    setSaving(true);
    try {
      const r = await actionFn({
        data: {
          action: "editVideo",
          groupId: group.id,
          title: title.trim() !== group.title ? title.trim() : undefined,
          captions: {
            instagram: ig && igText !== ig.caption ? igText : undefined,
            tiktok: tt && ttText !== tt.caption ? ttText : undefined,
          },
          video: file?.path
            ? { path: file.path, hash: file.hash ?? undefined, duration: file.duration ?? undefined }
            : undefined,
        },
      });
      const res = r as { changed?: number; storyDropped?: boolean };
      toast.success(
        res.changed
          ? "Vídeo actualizado" + (res.storyDropped ? " · la historia se canceló porque el vídeo nuevo dura más de 60 s" : "")
          : "No había cambios",
      );
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const src = file?.preview ?? cur.data?.url;
  return (
    <div className="basis-full rounded-lg border bg-secondary/40 p-3">
      <div className="grid gap-3 md:grid-cols-[160px_1fr]">
        <div>
          {src ? (
            <video src={src} controls playsInline className="aspect-[9/16] w-full rounded-md bg-black object-contain" />
          ) : (
            <div className="grid aspect-[9/16] w-full place-items-center rounded-md bg-muted text-xs text-muted-foreground">
              {cur.isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : "Sin vista previa"}
            </div>
          )}
          <label className="mt-2 flex cursor-pointer items-center justify-center gap-1 rounded border bg-background px-2 py-1.5 text-xs font-semibold hover:bg-secondary">
            <Upload className="h-4 w-4" /> Cambiar vídeo
            <input
              type="file"
              accept="video/mp4,video/quicktime,.mp4,.mov"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) pick(f);
                e.target.value = "";
              }}
            />
          </label>
          {file && (
            <p className={"mt-1 text-[11px] " + (file.error ? "text-red-700" : "text-muted-foreground")}>
              {file.error
                ? file.error
                : file.path
                  ? `Subido · ${file.duration ?? "?"} s`
                  : `Subiendo… ${Math.round(file.progress)} %`}
            </p>
          )}
          {file?.duration != null && hasStory && file.duration > 60 && (
            <p className="mt-1 text-[11px] text-amber-800 dark:text-amber-300">
              Dura más de 60 s: saldrá como reel y la historia se cancelará.
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Field label="Título interno">
            <input
              value={title}
              maxLength={200}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded border bg-background px-2 py-1.5 text-sm"
            />
          </Field>
          {ig && (
            <Field label={`Texto para Instagram${hasStory ? " (reel; las historias no llevan texto)" : ""}`}>
              <textarea
                value={igText}
                maxLength={2200}
                rows={5}
                onChange={(e) => setIgText(e.target.value)}
                className="w-full rounded border bg-background px-2 py-1.5 text-sm"
              />
              <span className="text-[11px] text-muted-foreground">{igText.length}/2200</span>
            </Field>
          )}
          {tt && (
            <Field label="Texto para TikTok">
              <textarea
                value={ttText}
                maxLength={2200}
                rows={4}
                onChange={(e) => setTtText(e.target.value)}
                className="w-full rounded border bg-background px-2 py-1.5 text-sm"
              />
              <span className="text-[11px] text-muted-foreground">{ttText.length}/2200</span>
            </Field>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={save}
              disabled={saving || (!!file && !file.path && !file.error)}
              className="inline-flex items-center gap-1 rounded bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Guardar cambios
            </button>
            <button onClick={onClose} className="rounded border px-3 py-1.5 text-sm">
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Month({ groups, tz }: { groups: Group[]; tz: string }) {
  const dayKey = (iso: string) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(iso));
  const byDay = new Map<string, Group[]>();
  for (const g of groups) {
    const k = dayKey(g.at);
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k)!.push(g);
  }
  const months = new Set(groups.map((g) => dayKey(g.at).slice(0, 7)));
  return (
    <div className="space-y-4 p-3">
      {[...months].sort().map((ym) => {
        const [yy, mm] = ym.split("-").map(Number);
        const start = new Date(Date.UTC(yy, mm - 1, 1));
        const pad = (start.getUTCDay() + 6) % 7;
        const days = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
        return (
          <div key={ym}>
            <h3 className="mb-2 text-sm font-bold capitalize">
              {new Intl.DateTimeFormat("es-ES", {
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              }).format(start)}
            </h3>
            <div className="grid grid-cols-7 gap-1 text-[11px]">
              {["L", "M", "X", "J", "V", "S", "D"].map((d) => (
                <div key={d} className="text-center font-semibold text-muted-foreground">
                  {d}
                </div>
              ))}
              {Array.from({ length: pad }, (_, i) => (
                <div key={"p" + i} />
              ))}
              {Array.from({ length: days }, (_, i) => {
                const k = `${ym}-${String(i + 1).padStart(2, "0")}`;
                const list = byDay.get(k) ?? [];
                return (
                  <div
                    key={k}
                    className={
                      "min-h-[56px] rounded border p-1 " + (list.length ? "bg-primary/5" : "")
                    }
                  >
                    <div className="font-semibold">{i + 1}</div>
                    {list.map((g) => {
                      const st = g.posts.every((p) => p.status === "published")
                        ? "bg-green-600"
                        : g.posts.some((p) => p.status === "failed")
                          ? "bg-red-600"
                          : "bg-primary";
                      return (
                        <div
                          key={g.id}
                          className={"mt-0.5 truncate rounded px-1 text-white " + st}
                          title={g.title || g.caption}
                        >
                          {new Intl.DateTimeFormat("es-ES", {
                            timeZone: tz,
                            hour: "2-digit",
                            minute: "2-digit",
                          }).format(new Date(g.at))}{" "}
                          {g.title}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
