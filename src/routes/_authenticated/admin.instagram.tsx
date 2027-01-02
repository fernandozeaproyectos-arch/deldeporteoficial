import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  listInstagramQueue,
  previewAutoInstagram,
  publishArticleToInstagram,
  regenerateIgCaption,
  saveIgCaption,
  setIgSkip,
} from "@/lib/instagram.functions";
import { previewAnalyticsCard, previewPrevias, publishAnalyticsCardNow } from "@/lib/ig-cards.functions";
import { Instagram, RefreshCw, Send, EyeOff, Save, CheckCircle2, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/instagram")({
  head: () => ({ meta: [{ title: "Instagram · DelDeporte CMS" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: AdminInstagram,
});

type Filter = "all" | "pending" | "published" | "skipped" | "error";

function AdminInstagram() {
  const fetchQueue = useServerFn(listInstagramQueue);
  const publishFn = useServerFn(publishArticleToInstagram);
  const regenFn = useServerFn(regenerateIgCaption);
  const saveFn = useServerFn(saveIgCaption);
  const skipFn = useServerFn(setIgSkip);
  const qc = useQueryClient();

  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [withStory, setWithStory] = useState(true);

  const { data, isLoading } = useQuery({
    queryKey: ["ig-queue"],
    queryFn: () => fetchQueue({ data: { limit: 60 } }),
    refetchInterval: 60_000,
  });

  const items = data?.items ?? [];
  const stats = data?.stats;

  const filtered = useMemo(() => {
    if (filter === "all") return items;
    if (filter === "pending") return items.filter((i) => i.ig_status === "pending" || i.ig_status === ("draft" as any));
    return items.filter((i) => i.ig_status === filter);
  }, [items, filter]);

  const current = items.find((i) => i.article_id === selected) ?? null;

  function open(id: string) {
    const item = items.find((i) => i.article_id === id);
    setSelected(id);
    setCaption(item?.caption ?? "");
  }

  const words = caption.trim() ? caption.trim().split(/\s+/).length : 0;
  const hashtags = (caption.match(/#[\wÁÉÍÓÚÑáéíóúñ]+/g) ?? []).length;

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
      await qc.invalidateQueries({ queryKey: ["ig-queue"] });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Instagram className="h-6 w-6 text-primary" /> Instagram
          </h1>
          <p className="text-sm text-muted-foreground">
            Revisa y edita cada publicación antes de lanzarla a @deldeporte.oficial.
          </p>
        </div>
        <button
          onClick={() => qc.invalidateQueries({ queryKey: ["ig-queue"] })}
          className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold"
        >
          <RefreshCw className="h-4 w-4" /> Actualizar
        </button>
      </header>

      <div className="grid gap-3 md:grid-cols-4">
        <Stat label="Publicadas" value={stats?.published ?? 0} />
        <Stat label="Pendientes" value={stats?.pending ?? 0} />
        <Stat label="Omitidas" value={stats?.skipped ?? 0} />
        <Stat label="Con error" value={stats?.error ?? 0} />
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {(["all", "pending", "published", "skipped", "error"] as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded px-3 py-1.5 font-semibold ${
              filter === f ? "bg-primary text-primary-foreground" : "bg-background border"
            }`}
          >
            {f === "all" ? "Todas" : f === "pending" ? "Pendientes" : f === "published" ? "Publicadas" : f === "skipped" ? "Omitidas" : "Errores"}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
        <section className="rounded-lg border bg-background">
          <header className="border-b px-4 py-3 text-sm font-semibold">Noticias publicadas ({filtered.length})</header>
          <ul className="divide-y">
            {isLoading && <li className="px-4 py-6 text-sm text-muted-foreground">Cargando…</li>}
            {!isLoading && filtered.length === 0 && (
              <li className="px-4 py-6 text-center text-sm text-muted-foreground">Nada por aquí.</li>
            )}
            {filtered.map((i) => (
              <li key={i.article_id}>
                <button
                  onClick={() => open(i.article_id)}
                  className={`flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-secondary/50 ${
                    selected === i.article_id ? "bg-secondary" : ""
                  }`}
                >
                  {i.image_url ? (
                    <img src={i.image_url} alt="" className="h-12 w-12 rounded object-cover" loading="lazy" />
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded bg-secondary text-[10px] text-muted-foreground">
                      sin foto
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{i.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {i.category} · {new Date(i.published_at).toLocaleString("es-MX", { timeZone: "America/Mexico_City" })}
                    </span>
                  </span>
                  <StatusBadge status={i.ig_status} />
                </button>
              </li>
            ))}
          </ul>
        </section>

        <aside className="rounded-lg border bg-background p-4">
          {!current && <p className="text-sm text-muted-foreground">Selecciona una noticia para editar su publicación.</p>}
          {current && (
            <div className="space-y-3">
              {current.image_url && (
                <>
                  <img
                    src={`/api/public/ig-cover/${encodeURIComponent(current.slug)}.svg`}
                    alt="Portada de Instagram"
                    className="aspect-[4/5] w-full rounded-md object-cover"
                  />
                  {withStory && (
                    <img
                      src={`/api/public/ig-story/${encodeURIComponent(current.slug)}.svg`}
                      alt="Historia de Instagram"
                      className="aspect-[9/16] w-full rounded-md object-cover"
                    />
                  )}
                </>
              )}


              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{words} palabras · {hashtags} hashtags · {caption.length}/2200</span>
                <StatusBadge status={current.ig_status} />
              </div>
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                rows={14}
                className="w-full rounded-md border bg-background p-3 text-sm leading-relaxed"
                placeholder="Texto de la publicación…"
              />
              {current.ig_error && (
                <p className="flex items-start gap-2 rounded bg-destructive/10 p-2 text-xs text-destructive">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {current.ig_error}
                </p>
              )}
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={withStory} onChange={(e) => setWithStory(e.target.checked)} />
                Publicar también en Historias
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const r = await regenFn({ data: { articleId: current.article_id } });
                      setCaption(r.caption);
                    }, "Texto regenerado")
                  }
                  className="flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold disabled:opacity-50"
                >
                  <RefreshCw className="h-4 w-4" /> Regenerar
                </button>
                <button
                  disabled={busy || current.ig_status === "published"}
                  onClick={() => run(() => saveFn({ data: { articleId: current.article_id, caption } }), "Borrador guardado")}
                  className="flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold disabled:opacity-50"
                >
                  <Save className="h-4 w-4" /> Guardar
                </button>
                <button
                  disabled={busy}
                  onClick={() =>
                    run(
                      () =>
                        skipFn({
                          data: {
                            articleId: current.article_id,
                            skip: current.ig_status !== "skipped",
                            caption,
                          },
                        }),
                      current.ig_status === "skipped" ? "Vuelve a la cola" : "Noticia omitida",
                    )
                  }
                  className="flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold disabled:opacity-50"
                >
                  <EyeOff className="h-4 w-4" /> {current.ig_status === "skipped" ? "Reactivar" : "Omitir"}
                </button>
                <button
                  disabled={busy || current.ig_status === "published" || !current.image_url}
                  onClick={() =>
                    run(
                      () =>
                        publishFn({
                          data: { articleId: current.article_id, caption, story: withStory },
                        }),
                      "Publicado en Instagram",
                    )
                  }
                  className="flex items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                >
                  <Send className="h-4 w-4" /> Publicar
                </button>
              </div>
              {current.ig_media_id && (
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary" /> ID en Instagram: {current.ig_media_id}
                </p>
              )}
            </div>
          )}
        </aside>
      </div>
      <AutoSelection />
      <AnalyticsCards />
      <PreviasPreview />
    </div>
  );
}

/** Qué publicaría ahora el proceso automático y por qué descarta cada nota. */
function AutoSelection() {
  const previewFn = useServerFn(previewAutoInstagram);
  const [open, setOpen] = useState(false);
  const { data, isFetching, refetch, error } = useQuery({
    queryKey: ["ig-auto-preview"],
    queryFn: () => previewFn(),
    enabled: open,
  });
  return (
    <section className="rounded-lg border bg-background">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold">Publicación automática: qué saldría ahora</h2>
          <p className="text-xs text-muted-foreground">
            Últimas 12 h. Primero Real Madrid, Barcelona, Chivas y América; después el top 20 del Balón de Oro, figuras, México y los grandes de Europa.
          </p>
        </div>
        <button
          onClick={() => (open ? refetch() : setOpen(true))}
          className="flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-semibold"
        >
          <RefreshCw className={"h-4 w-4 " + (isFetching ? "animate-spin" : "")} /> {open ? "Recalcular" : "Ver selección"}
        </button>
      </header>
      {open && (
        <ul className="divide-y text-sm">
          {error && <li className="px-4 py-3 text-destructive">{(error as Error).message}</li>}
          {isFetching && !data && <li className="px-4 py-3 text-muted-foreground">Calculando…</li>}
          {data && data.decisions.length === 0 && (
            <li className="px-4 py-3 text-muted-foreground">No hay noticias con imagen en las últimas 12 horas.</li>
          )}
          {data?.data && (
            <li className="space-y-2 bg-amber-50 px-4 py-3 dark:bg-amber-950/30">
              <div className="text-sm font-semibold">
                Sin noticias de las prioridades: {data.data.due ? "sale esta pieza de datos" : "pieza de datos de ejemplo"}
              </div>
              <div className="text-xs text-muted-foreground">{data.data.why}</div>
              <div className="grid max-w-xl grid-cols-2 gap-2">
                <div className="overflow-hidden rounded border [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: data.data.post }} />
                <div className="overflow-hidden rounded border [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: data.data.story }} />
              </div>
              <pre className="whitespace-pre-wrap rounded bg-muted p-3 text-xs">{data.data.caption}</pre>
            </li>
          )}
          {data?.decisions.map((d) => (
            <li key={d.slug} className={"px-4 py-3 " + (d.decision === "publicar" ? "bg-emerald-50 dark:bg-emerald-950/30" : "")}>
              <div className="flex items-start justify-between gap-3">
                <span className="font-medium">{d.title}</span>
                <span className="shrink-0 rounded bg-secondary px-2 py-0.5 text-xs font-bold">{d.score} pts</span>
              </div>
              <div className="mt-1 text-xs">
                {d.decision === "publicar" ? (
                  <strong className="text-emerald-700">✅ Es la siguiente en salir</strong>
                ) : d.decision === "publicada" ? (
                  <span className="text-muted-foreground">Ya publicada en Instagram</span>
                ) : (
                  <span className="text-amber-700">⏸ {d.why}</span>
                )}
                {d.reasons.length > 0 && <span className="text-muted-foreground"> · {d.reasons.join(" · ")}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AnalyticsCards() {
  const previewFn = useServerFn(previewAnalyticsCard);
  const publishFn = useServerFn(publishAnalyticsCardNow);
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const { data, isFetching, refetch, error } = useQuery({
    queryKey: ["ig-card-preview"],
    queryFn: () => previewFn(),
    enabled: open,
  });
  const publish = async () => {
    if (!confirm("¿Publicar ya esta pieza en Instagram (post + historia)?")) return;
    setSending(true);
    try {
      await publishFn();
      toast.success("Pieza publicada en Instagram");
      refetch();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSending(false);
    }
  };
  return (
    <section className="rounded-lg border bg-background">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold">Piezas de Analytics: Duelo y Ficha del equipo</h2>
          <p className="text-xs text-muted-foreground">
            Duelo de 6 a 1 h antes de un partido destacado (Champions primero); Ficha del equipo a las 17:00 UTC los días sin Duelo. Máximo 2 al día y solo ligas activas.
          </p>
        </div>
        <button
          onClick={() => (open ? refetch() : setOpen(true))}
          className="flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-semibold"
        >
          <RefreshCw className={"h-4 w-4 " + (isFetching ? "animate-spin" : "")} /> {open ? "Recalcular" : "Ver pieza"}
        </button>
      </header>
      {open && (
        <div className="space-y-3 p-4 text-sm">
          {error && <p className="text-destructive">{(error as Error).message}</p>}
          {isFetching && !data && <p className="text-muted-foreground">Calculando…</p>}
          {data && (
            <>
              <p>
                <strong>{data.dueNow ? "✅ Toca ahora: " : "⏸ Ahora no toca: "}</strong>
                {data.why}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {data.leagues.map((l) => (
                  <span
                    key={l.id}
                    className={"rounded px-2 py-0.5 text-xs " + (l.active ? "bg-emerald-100 text-emerald-800" : "bg-muted text-muted-foreground line-through")}
                    title={l.active ? "Liga activa" : "De vacaciones: no se publican piezas"}
                  >
                    {l.name}
                  </span>
                ))}
              </div>
              {data.card ? (
                <>
                  <p className="text-xs text-muted-foreground">
                    {data.dueNow ? "Pieza que sale en el próximo turno" : "Ejemplo de la pieza que saldría"}: {data.card.reason}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="overflow-hidden rounded border [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: data.card.post }} />
                    <div className="overflow-hidden rounded border [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: data.card.story }} />
                  </div>
                  <pre className="whitespace-pre-wrap rounded bg-muted p-3 text-xs">{data.card.caption}</pre>
                  <button
                    onClick={publish}
                    disabled={sending}
                    className="flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" /> {sending ? "Publicando…" : "Publicar ya (post + historia)"}
                  </button>
                </>
              ) : (
                <p className="text-muted-foreground">No hay ninguna pieza posible con datos reales ahora mismo.</p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

function PreviasPreview() {
  const previewFn = useServerFn(previewPrevias);
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState<string | null>(null);
  const { data, isFetching, refetch, error } = useQuery({
    queryKey: ["previas-preview"],
    queryFn: () => previewFn(),
    enabled: open,
  });
  return (
    <section className="rounded-lg border bg-background">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold">Previas automáticas en la web</h2>
          <p className="text-xs text-muted-foreground">
            Notas originales con datos de Analytics, de 36 a 12 h antes de los partidos importantes. Máximo 3 al día; si la revisión de calidad pone pegas, quedan en revisión.
          </p>
        </div>
        <button
          onClick={() => (open ? refetch() : setOpen(true))}
          className="flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-semibold"
        >
          <RefreshCw className={"h-4 w-4 " + (isFetching ? "animate-spin" : "")} /> {open ? "Recalcular" : "Ver previas"}
        </button>
      </header>
      {open && (
        <ul className="divide-y text-sm">
          {error && <li className="px-4 py-3 text-destructive">{(error as Error).message}</li>}
          {isFetching && !data && <li className="px-4 py-3 text-muted-foreground">Calculando…</li>}
          {data && data.decisions.length === 0 && (
            <li className="px-4 py-3 text-muted-foreground">No hay partidos destacados entre 12 y 36 horas, en ligas activas.</li>
          )}
          {data?.decisions.map((d) => (
            <li key={d.fixture} className="px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <span className="font-medium">{d.title ?? d.fixture}</span>
                <span className="shrink-0 rounded bg-secondary px-2 py-0.5 text-xs font-bold">{d.score} pts</span>
              </div>
              <div className="mt-1 text-xs">
                {d.decision === "publicar" ? (
                  <strong className="text-emerald-700">✅ Se escribe en el próximo turno{d.status === "review" ? " (quedará en revisión)" : ""}</strong>
                ) : d.decision === "publicada" ? (
                  <span className="text-muted-foreground">Ya escrita ({d.status})</span>
                ) : (
                  <span className="text-amber-700">⏸ {d.why}</span>
                )}
                {d.why && d.decision === "publicar" && <span className="text-muted-foreground"> · {d.why}</span>}
                {d.html && (
                  <button className="ml-2 underline" onClick={() => setShown(shown === d.fixture ? null : d.fixture)}>
                    {shown === d.fixture ? "Ocultar texto" : "Ver texto"}
                  </button>
                )}
              </div>
              {shown === d.fixture && d.html && (
                <div className="prose prose-sm mt-3 max-w-none rounded border p-3 dark:prose-invert">
                  <p className="font-semibold">{d.excerpt}</p>
                  <div dangerouslySetInnerHTML={{ __html: d.html }} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border bg-background p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    published: "bg-primary/10 text-primary",
    pending: "bg-secondary text-foreground/70",
    draft: "bg-amber-500/10 text-amber-600",
    skipped: "bg-muted text-muted-foreground",
    error: "bg-destructive/10 text-destructive",
  };
  const label: Record<string, string> = {
    published: "publicado",
    pending: "pendiente",
    draft: "borrador",
    skipped: "omitido",
    error: "error",
  };
  return (
    <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${map[status] ?? map["pending"]}`}>
      {label[status] ?? status}
    </span>
  );
}
