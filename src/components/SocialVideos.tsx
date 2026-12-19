// Vídeos del corresponsal en el Instagram y el TikTok de DelDeporte, con la
// evolución de sus vistas. Se renueva solo cada minuto.
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { correspondentVideos } from "@/lib/stats.functions";
import { compact } from "@/lib/stats";

type Video = Awaited<ReturnType<typeof correspondentVideos>>["videos"][number];
type Point = { at: string; views: number };

const PLATFORM = {
  instagram: { name: "Instagram", cls: "bg-pink-600 text-white" },
  tiktok: { name: "TikTok", cls: "bg-black text-white" },
} as const;

const ago = (iso: string | null) => {
  if (!iso) return "sin leer aún";
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "ahora mismo";
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  return h < 48 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`;
};

function Gain({ v, label }: { v: number | null; label: string }) {
  if (v == null) return null;
  return (
    <span
      className={
        "rounded px-1.5 py-0.5 text-xs font-semibold tabular-nums " +
        (v > 0 ? "bg-green-100 text-green-800" : "bg-secondary text-muted-foreground")
      }
    >
      +{compact(v)} {label}
    </span>
  );
}

function Spark({ pts }: { pts: Point[] }) {
  if (pts.length < 2)
    return (
      <div className="h-10 text-xs text-muted-foreground">Gráfica en cuanto haya 2 lecturas</div>
    );
  const min = Math.min(...pts.map((p) => p.views)),
    max = Math.max(...pts.map((p) => p.views));
  const t0 = Date.parse(pts[0].at),
    t1 = Date.parse(pts[pts.length - 1].at) || t0 + 1;
  const d = pts
    .map((p, i) => {
      const x = ((Date.parse(p.at) - t0) / (t1 - t0 || 1)) * 100;
      const y = 38 - ((p.views - min) / (max - min || 1)) * 36;
      return (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    })
    .join(" ");
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-10 w-full" aria-hidden>
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        className="text-primary"
      />
    </svg>
  );
}

function BigChart({ pts }: { pts: Point[] }) {
  const [hover, setHover] = useState<number | null>(null);
  if (pts.length < 2)
    return (
      <p className="text-sm text-muted-foreground">
        Aún no hay suficientes lecturas. Se toma una cada 15 minutos.
      </p>
    );
  const W = 600,
    H = 200,
    P = 8;
  const min = Math.min(...pts.map((p) => p.views)),
    max = Math.max(...pts.map((p) => p.views));
  const t0 = Date.parse(pts[0].at),
    t1 = Date.parse(pts[pts.length - 1].at);
  const xy = pts.map((p) => [
    P + ((Date.parse(p.at) - t0) / (t1 - t0 || 1)) * (W - 2 * P),
    H - P - ((p.views - min) / (max - min || 1)) * (H - 2 * P),
  ]);
  const h = hover != null ? pts[hover] : pts[pts.length - 1];
  return (
    <div>
      <p className="mb-1 text-sm tabular-nums" aria-live="polite">
        <b>{h.views.toLocaleString("es")}</b> vistas ·{" "}
        {new Date(h.at).toLocaleString("es", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })}
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-48 w-full touch-none rounded bg-secondary/40"
        role="img"
        aria-label="Evolución de vistas"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const x = ((e.clientX - r.left) / r.width) * W;
          let best = 0;
          xy.forEach(([px], i) => {
            if (Math.abs(px - x) < Math.abs(xy[best][0] - x)) best = i;
          });
          setHover(best);
        }}
        onPointerLeave={() => setHover(null)}
      >
        <path
          d={
            "M" +
            xy.map(([x, y]) => `${x} ${y}`).join(" L") +
            ` L${xy[xy.length - 1][0]} ${H - P} L${xy[0][0]} ${H - P} Z`
          }
          className="fill-primary/15"
        />
        <path
          d={"M" + xy.map(([x, y]) => `${x} ${y}`).join(" L")}
          fill="none"
          strokeWidth="2.5"
          className="stroke-primary"
        />
        {hover != null && (
          <circle cx={xy[hover][0]} cy={xy[hover][1]} r="5" className="fill-primary" />
        )}
      </svg>
      <div className="mt-1 flex justify-between text-xs text-muted-foreground">
        <span>
          {new Date(pts[0].at).toLocaleString("es", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
        <span>
          {new Date(pts[pts.length - 1].at).toLocaleString("es", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
      </div>
    </div>
  );
}

function Card({ v, open, onToggle }: { v: Video; open: boolean; onToggle: () => void }) {
  const p = PLATFORM[v.platform];
  return (
    <li
      className={"rounded-lg border bg-background " + (open ? "sm:col-span-2 lg:col-span-3" : "")}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full gap-3 p-3 text-left"
      >
        <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded bg-secondary">
          {v.thumb && (
            <img
              src={v.thumb}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          )}
          <span className={"absolute left-0 top-0 rounded-br px-1 text-[10px] font-bold " + p.cls}>
            {p.name}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-2xl font-black tabular-nums">
            {compact(v.views)}{" "}
            <span className="text-sm font-normal text-muted-foreground">vistas</span>
          </p>
          <div className="mt-1 flex flex-wrap gap-1">
            <Gain v={v.gain1h} label="última hora" />
            <Gain v={v.gain24h} label="24 h" />
          </div>
          <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
            {v.caption || "Sin texto"}
          </p>
          <Spark pts={v.series} />
        </div>
      </button>
      {open && (
        <div className="grid gap-3 border-t p-3">
          <BigChart pts={v.series} />
          <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            {(
              [
                ["Me gusta", v.likes],
                ["Comentarios", v.comments],
                ["Compartidos", v.shares],
                ["Publicado", null],
              ] as const
            ).map(([l, n]) => (
              <div key={l} className="rounded bg-secondary p-2">
                <dt className="text-xs">{l}</dt>
                <dd className="font-bold tabular-nums">
                  {l === "Publicado"
                    ? new Date(v.published_at).toLocaleDateString("es")
                    : compact(n)}
                </dd>
              </div>
            ))}
          </dl>
          <p className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            Última lectura {ago(v.checked_at)}
            {v.permalink && (
              <a
                href={v.permalink}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-primary underline"
              >
                Ver en {p.name}
              </a>
            )}
          </p>
        </div>
      )}
    </li>
  );
}

export function SocialVideos({ bureau }: { bureau?: string }) {
  const load = useServerFn(correspondentVideos);
  const qc = useQueryClient();
  const key = ["correspondent-videos", bureau ?? ""];
  const { data, error, isFetching } = useQuery({
    queryKey: key,
    queryFn: () => load({ data: bureau ? { bureau } : {} }),
    refetchInterval: 60_000,
    retry: false,
  });
  const [platform, setPlatform] = useState<"all" | "instagram" | "tiktok">("all");
  const [sort, setSort] = useState<"recent" | "views" | "growth">("recent");
  const [open, setOpen] = useState<string | null>(null);
  const [forcing, setForcing] = useState(false);

  const list = useMemo(() => {
    const v = (data?.videos ?? []).filter((x) => platform === "all" || x.platform === platform);
    if (sort === "views") return [...v].sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
    if (sort === "growth") return [...v].sort((a, b) => (b.gain24h ?? 0) - (a.gain24h ?? 0));
    return v;
  }, [data, platform, sort]);

  async function force() {
    setForcing(true);
    try {
      qc.setQueryData(key, await load({ data: { ...(bureau ? { bureau } : {}), force: true } }));
    } finally {
      setForcing(false);
    }
  }

  const t = data?.totals;
  return (
    <section aria-labelledby="vid-h" className="grid gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="vid-h" className="text-lg font-bold">
            Tus vídeos en Instagram y TikTok de DelDeporte
          </h2>
          <p className="text-xs text-muted-foreground">
            Se lee cada 15 minutos y la página se actualiza sola. Toca un vídeo para ver su
            evolución.
          </p>
        </div>
        <button
          type="button"
          onClick={force}
          disabled={forcing || isFetching}
          className="rounded border px-3 py-1 text-sm disabled:opacity-50"
        >
          {forcing ? "Leyendo cifras…" : "Actualizar cifras ahora"}
        </button>
      </div>
      {error && !data && (
        <p role="alert" className="rounded bg-secondary p-3 text-sm">
          {error instanceof Error && error.message.length < 140
            ? error.message
            : "No se pudieron cargar tus vídeos."}
        </p>
      )}
      {!data && !error && <p className="text-sm">Cargando vídeos…</p>}
      {data && (
        <>
          {data.errors.length > 0 && (
            <p className="rounded bg-amber-50 p-2 text-xs text-amber-800">
              Algunas cifras no se pudieron renovar ({data.errors.join(" · ")}). Se muestran las
              últimas leídas.
            </p>
          )}
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {(
              [
                ["Vídeos", t!.videos],
                ["Vistas totales", t!.views],
                ["Vistas últimas 24 h", t!.gain24h],
                ["Me gusta", t!.likes],
                ["Comentarios", t!.comments],
                ["Compartidos", t!.shares],
              ] as const
            ).map(([l, n]) => (
              <div
                key={l}
                className={
                  "rounded-lg p-3 " + (l === "Vistas últimas 24 h" ? "bg-green-50" : "bg-secondary")
                }
              >
                <dt className="text-xs">{l}</dt>
                <dd className="text-2xl font-black tabular-nums">
                  {l === "Vistas últimas 24 h" ? "+" : ""}
                  {compact(n)}
                </dd>
              </div>
            ))}
          </dl>
          {data.videos.length === 0 ? (
            <p className="rounded border p-4 text-sm text-muted-foreground">
              Todavía no hay vídeos tuyos publicados desde DelDeporte en Instagram o TikTok.
              Aparecerán aquí en cuanto la redacción publique uno a tu nombre.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap gap-2 text-sm">
                {(["all", "instagram", "tiktok"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={platform === k}
                    onClick={() => setPlatform(k)}
                    className={
                      "rounded-full border px-3 py-1 " +
                      (platform === k ? "bg-primary text-primary-foreground" : "")
                    }
                  >
                    {k === "all" ? "Todas" : PLATFORM[k].name}
                  </button>
                ))}
                <select
                  aria-label="Ordenar"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as typeof sort)}
                  className="ml-auto rounded border bg-background px-2 py-1"
                >
                  <option value="recent">Más recientes</option>
                  <option value="views">Más vistas</option>
                  <option value="growth">Más crecimiento (24 h)</option>
                </select>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((v) => (
                  <Card
                    key={v.id}
                    v={v}
                    open={open === v.id}
                    onToggle={() => setOpen(open === v.id ? null : v.id)}
                  />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
