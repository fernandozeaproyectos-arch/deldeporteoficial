/* eslint-disable @typescript-eslint/no-explicit-any -- el cliente de Supabase de servidor no tiene tipos generados para estas tablas (mismo patrón que el resto de src/lib/social) */
// Social Media Analytics: panel de rendimiento de los vídeos de DelDeporte en
// Instagram y TikTok, por corresponsal, con antes y después, histórico,
// proyecciones (marcadas como estimación) e informes PDF y CSV.
// Administración ve todo; un corresponsal solo lo suyo (lo decide el servidor).
import { Fragment, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Download,
  ExternalLink,
  FileText,
  Info,
  Link2,
  Loader2,
  RefreshCw,
  Upload,
} from "lucide-react";
import {
  saveSocialBaseline,
  socialAnalytics,
  socialClaim,
  socialImportable,
  socialStatsAccess,
} from "@/lib/social-studio.functions";
import { toCsv } from "@/lib/social/analytics";

type Report = Awaited<ReturnType<typeof socialAnalytics>>;
type V = Report["videos"][number];

const nf = new Intl.NumberFormat("es-ES");
const n = (v: number | null | undefined, d = 0) =>
  v == null ? "—" : nf.format(Number(v.toFixed(d)));
const compact = (v: number | null | undefined) =>
  v == null
    ? "—"
    : new Intl.NumberFormat("es-ES", { notation: "compact", maximumFractionDigits: 1 }).format(v);
const pct = (v: number | null | undefined) =>
  v == null ? "—" : `${v.toFixed(1).replace(".", ",")} %`;
const secs = (ms: number | null | undefined) =>
  ms == null ? "—" : `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
const hours = (ms: number | null | undefined) =>
  ms == null ? "—" : `${nf.format(Math.round(ms / 3600000))} h`;
const date = (iso: string) =>
  new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" }).format(
    new Date(iso),
  );
const day = (d: number) => new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
const PLATFORM: Record<string, string> = { instagram: "Instagram", tiktok: "TikTok" };
const PRESETS = [
  [7, "7 días"],
  [30, "30 días"],
  [90, "90 días"],
  [365, "1 año"],
] as const;

function Change({ v }: { v: number | null }) {
  if (v == null) return <span className="text-xs text-muted-foreground">sin periodo anterior</span>;
  const up = v >= 0;
  return (
    <span
      className={
        "inline-flex items-center gap-0.5 text-xs font-bold " +
        (up ? "text-green-700" : "text-red-700")
      }
    >
      {up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
      {Math.abs(v).toFixed(0)} % vs periodo anterior
    </span>
  );
}

function Kpi({
  label,
  value,
  sub,
  change,
}: {
  label: string;
  value: string;
  sub?: string;
  change?: number | null;
}) {
  return (
    <div className="rounded-xl border bg-card p-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-3xl leading-none tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
      {change !== undefined && (
        <div className="mt-1">
          <Change v={change} />
        </div>
      )}
    </div>
  );
}

function Card({
  title,
  children,
  right,
}: {
  title: string;
  children: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl uppercase leading-none">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export function SocialAnalytics() {
  const accessFn = useServerFn(socialStatsAccess);
  const reportFn = useServerFn(socialAnalytics);
  const qc = useQueryClient();
  const access = useQuery({
    queryKey: ["social-stats-access"],
    queryFn: () => accessFn(),
    retry: false,
  });
  const [bureau, setBureau] = useState<string | null>(null);
  const [platform, setPlatform] = useState<"instagram" | "tiktok" | null>(null);
  const [range, setRange] = useState({ from: day(30), to: day(0) });
  const [refreshing, setRefreshing] = useState(false);
  const a = access.data;
  const effBureau = a?.admin ? bureau : (a?.own?.slug ?? null);
  const key = ["social-analytics", effBureau, platform, range.from, range.to];
  const q = useQuery({
    queryKey: key,
    queryFn: () =>
      reportFn({ data: { bureau: effBureau, platform, from: range.from, to: range.to } }),
    enabled: !!a,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });

  async function refresh() {
    setRefreshing(true);
    try {
      const r = await reportFn({
        data: { bureau: effBureau, platform, from: range.from, to: range.to, refresh: true },
      });
      qc.setQueryData(key, r);
      toast.success("Cifras actualizadas desde Instagram y TikTok");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRefreshing(false);
    }
  }

  if (access.isLoading)
    return (
      <div className="p-10 text-center">
        <Loader2 className="mx-auto h-6 w-6 animate-spin" />
      </div>
    );
  if (access.error || (a && !a.admin && !a.own))
    return (
      <p className="m-6 rounded-xl border p-6 text-center text-sm text-muted-foreground">
        Estas estadísticas son para administración y para corresponsales con su perfil vinculado a
        su cuenta. Si eres corresponsal, pide que vinculen tu perfil.
      </p>
    );

  const r = q.data;
  const name = a?.admin
    ? bureau
      ? (a.bureaus.find((b) => b.slug === bureau)?.name ?? bureau)
      : "Todas las publicaciones de DelDeporte"
    : (a?.own?.name ?? "");
  const days = Math.round((Date.parse(range.to) - Date.parse(range.from)) / 86400000) + 1;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-3 py-6 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">
            Social Media Analytics
          </p>
          <h1 className="font-display text-3xl uppercase leading-none sm:text-4xl">{name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Vídeos en el Instagram y el TikTok de DelDeporte ·{" "}
            {r
              ? `actualizado ${new Date(r.at).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`
              : "cargando…"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/studio"
            className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold hover:bg-secondary"
          >
            <Upload className="h-4 w-4" /> Studio
          </Link>
          <button
            onClick={refresh}
            disabled={refreshing || !r}
            className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold hover:bg-secondary disabled:opacity-50"
          >
            <RefreshCw className={"h-4 w-4 " + (refreshing ? "animate-spin" : "")} /> Actualizar
          </button>
          <button
            disabled={!r}
            onClick={() => r && exportCsv(r, name)}
            className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold hover:bg-secondary disabled:opacity-50"
          >
            <Download className="h-4 w-4" /> CSV
          </button>
          <button
            disabled={!r}
            onClick={() =>
              r && exportPdf(r, name).catch(() => toast.error("No se pudo generar el PDF"))
            }
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            <FileText className="h-4 w-4" /> Informe PDF
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3 text-sm">
        {a?.admin && (
          <select
            value={bureau ?? ""}
            onChange={(e) => setBureau(e.target.value || null)}
            className="rounded-md border bg-background px-2 py-1.5"
          >
            <option value="">Todas las publicaciones</option>
            {a.bureaus.map((b) => (
              <option key={b.slug} value={b.slug}>
                {b.name}
              </option>
            ))}
          </select>
        )}
        <select
          value={platform ?? ""}
          onChange={(e) => setPlatform((e.target.value || null) as any)}
          className="rounded-md border bg-background px-2 py-1.5"
        >
          <option value="">Instagram y TikTok</option>
          <option value="instagram">Solo Instagram</option>
          <option value="tiktok">Solo TikTok</option>
        </select>
        {PRESETS.map(([d, l]) => (
          <button
            key={d}
            onClick={() => setRange({ from: day(d - 1), to: day(0) })}
            className={
              "rounded-md border px-2.5 py-1.5 font-semibold " +
              (days === d && range.to === day(0)
                ? "border-primary bg-primary text-primary-foreground"
                : "hover:border-primary")
            }
          >
            {l}
          </button>
        ))}
        <span className="inline-flex items-center gap-1">
          <CalendarDays className="h-4 w-4 text-muted-foreground" />
          <input
            type="date"
            value={range.from}
            max={range.to}
            onChange={(e) => setRange((x) => ({ ...x, from: e.target.value }))}
            className="rounded-md border bg-background px-2 py-1"
          />{" "}
          –
          <input
            type="date"
            value={range.to}
            min={range.from}
            max={day(0)}
            onChange={(e) => setRange((x) => ({ ...x, to: e.target.value }))}
            className="rounded-md border bg-background px-2 py-1"
          />
        </span>
      </div>

      {q.isLoading && (
        <div className="p-10 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin" />
        </div>
      )}
      {q.error && (
        <p className="rounded-xl bg-red-50 p-4 text-sm text-red-800">
          {(q.error as Error).message}
        </p>
      )}
      {r && <Body r={r} admin={!!a?.admin} bureau={effBureau} />}
    </div>
  );
}

function Body({ r, admin, bureau }: { r: Report; admin: boolean; bureau: string | null }) {
  const t = r.totals;
  const c = r.compare.change;
  const empty = !r.videos.length;
  return (
    <div className="space-y-4">
      {empty && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Aún no hay vídeos {bureau ? "asignados a este perfil" : "medidos"}.{" "}
          {admin
            ? "Vincula aquí abajo las publicaciones ya subidas a mano a Instagram o TikTok, o programa vídeos nuevos en el Studio."
            : "En cuanto se publiquen o vinculen tus vídeos aparecerán aquí."}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Kpi
          label="Reproducciones"
          value={compact(t.views)}
          sub={`${t.videos} vídeos publicados en el periodo`}
          change={c.views}
        />
        <Kpi label="Media por vídeo" value={compact(t.avgViews)} change={c.avgViews} />
        <Kpi
          label="Interacción"
          value={pct(t.engagementRate)}
          sub={`${compact(t.engagements)} me gusta, comentarios, compartidos y guardados`}
          change={c.engagementRate}
        />
        <Kpi label="Alcance (Instagram)" value={compact(t.reach)} sub="cuentas únicas" />
        <Kpi label="Me gusta" value={compact(t.likes)} />
        <Kpi label="Comentarios" value={compact(t.comments)} />
        <Kpi label="Compartidos" value={compact(t.shares)} />
        <Kpi label="Guardados (Instagram)" value={compact(t.saves)} />
        <Kpi label="Tiempo medio visto" value={secs(t.avg_watch_ms)} sub="reels de Instagram" />
        <Kpi label="Tiempo total visto" value={hours(t.total_watch_ms)} sub="reels de Instagram" />
        <Kpi
          label="Histórico total"
          value={compact(r.allTime.views)}
          sub={`${r.allTime.videos} vídeos desde el inicio`}
        />
        {r.web ? (
          <Kpi
            label="Visitas en DelDeporte.com"
            value={compact(r.web.period)}
            sub={`a sus ${r.web.pieces} piezas · ${compact(r.web.total)} en total`}
          />
        ) : (
          <Kpi
            label="Seguidores"
            value={compact(
              r.growth.reduce<number | null>(
                (a, g) => (g.end ? (a ?? 0) + g.end.followers : a),
                null,
              ),
            )}
            sub="Instagram + TikTok"
          />
        )}
      </div>

      {bureau && <BeforeAfter r={r} admin={admin} bureau={bureau} />}

      <Card
        title="Evolución de reproducciones"
        right={
          <span className="text-xs text-muted-foreground">
            {r.measuredSince ? `Medido desde el ${date(r.measuredSince)}` : "Sin lecturas todavía"}
          </span>
        }
      >
        {r.series.length > 1 ? (
          <Evolution r={r} />
        ) : (
          <p className="text-sm text-muted-foreground">
            La gráfica se dibuja con al menos dos días de lecturas. El sistema lee las cifras cada
            15 minutos.
          </p>
        )}
      </Card>

      {r.share && (
        <Card title="Parte atribuible">
          <p className="text-sm">
            Sus vídeos del periodo suman <b>{compact(r.share.own)}</b> reproducciones
            {r.share.pct != null ? (
              <>
                {" "}
                — el <b>{pct(r.share.pct)}</b> de las reproducciones de todos los vídeos de
                DelDeporte publicados en esas fechas.
              </>
            ) : (
              "."
            )}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Así se separa lo que aporta el corresponsal del crecimiento general de las cuentas.
          </p>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Mejores vídeos">
          <ol className="space-y-2">
            {r.ranking.map((v, i) => (
              <VideoRow key={v.id} v={v} i={i} />
            ))}
            {!r.ranking.length && (
              <p className="text-sm text-muted-foreground">Sin vídeos en el periodo.</p>
            )}
          </ol>
        </Card>
        <div className="space-y-4">
          <Card title="Mejores horarios">
            <Bars
              rows={r.best.hours.map((h) => ({
                label: h.label,
                value: h.median,
                note: `${h.videos} vídeos`,
              }))}
            />
            <div className="mt-3">
              <Bars
                rows={r.best.weekdays.map((h) => ({
                  label: h.label,
                  value: h.median,
                  note: `${h.videos} vídeos`,
                }))}
              />
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Mediana de reproducciones según la hora de publicación (hora de Madrid). Con pocos
              vídeos es orientativo.
            </p>
          </Card>
          <Card title="Formatos y temas">
            <Bars
              rows={r.formats.map((f) => ({
                label: f.label,
                value: f.avgViews ?? 0,
                note: `${f.videos} vídeos · ${pct(f.engagementRate)}`,
              }))}
            />
            {r.topics.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {r.topics.map((x) => (
                  <span key={x.tag} className="rounded-full bg-secondary px-2 py-1 text-xs">
                    <b>{x.tag}</b> · {compact(x.median)}{" "}
                    <span className="text-muted-foreground">({x.videos})</span>
                  </span>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Card title="Seguidores de las cuentas">
        <div className="grid gap-3 md:grid-cols-2">
          {r.growth.map((g) => (
            <div key={g.platform} className="rounded-lg border p-3">
              <p className="font-semibold">{PLATFORM[g.platform]}</p>
              {g.end ? (
                <>
                  <p className="font-display text-3xl">{n(g.end.followers)}</p>
                  <p className="text-xs text-muted-foreground">
                    {g.change != null
                      ? `${g.change >= 0 ? "+" : ""}${n(g.change)} en el periodo`
                      : "Sin lectura al inicio del periodo"}{" "}
                    · medido desde {g.measuredSince ? date(g.measuredSince) : "—"}
                  </p>
                  {Array.isArray((g.demographics as any)?.country) &&
                    (g.demographics as any).country.length > 0 && (
                      <p className="mt-2 text-xs">
                        Países:{" "}
                        {(g.demographics as any).country
                          .slice(0, 5)
                          .map((x: any) => `${x.key} ${n(x.value)}`)
                          .join(" · ")}
                      </p>
                    )}
                  {Array.isArray((g.demographics as any)?.age) &&
                    (g.demographics as any).age.length > 0 && (
                      <p className="text-xs">
                        Edades:{" "}
                        {(g.demographics as any).age
                          .slice(0, 4)
                          .map((x: any) => `${x.key} ${n(x.value)}`)
                          .join(" · ")}
                      </p>
                    )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Sin lecturas aún (se toma una al día si la cuenta está conectada).
                </p>
              )}
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Los seguidores son de toda la cuenta de DelDeporte: no se pueden atribuir a un vídeo
          concreto.
        </p>
      </Card>

      <Card
        title="Todos los vídeos"
        right={<span className="text-xs text-muted-foreground">{r.videos.length} vídeos</span>}
      >
        <VideoTable videos={r.videos} />
      </Card>

      {admin && <Importer bureau={bureau} />}

      <Card title="Qué se puede medir">
        <div className="grid gap-3 text-xs md:grid-cols-3">
          {(["instagram", "tiktok"] as const).map((p) => (
            <div key={p}>
              <p className="mb-1 font-bold">{PLATFORM[p]}</p>
              <ul className="space-y-0.5">
                {r.availability[p].available.map((x) => (
                  <li key={x}>✓ {x}</li>
                ))}
              </ul>
              <ul className="mt-1 space-y-0.5 text-muted-foreground">
                {r.availability[p].missing.map((x) => (
                  <li key={x}>✗ {x}</li>
                ))}
              </ul>
            </div>
          ))}
          <div>
            <p className="mb-1 font-bold">DelDeporte.com</p>
            <ul className="space-y-0.5 text-muted-foreground">
              {r.availability.web.missing.map((x) => (
                <li key={x}>✗ {x}</li>
              ))}
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
}

function BeforeAfter({ r, admin, bureau }: { r: Report; admin: boolean; bureau: string }) {
  const saveFn = useServerFn(saveSocialBaseline);
  const qc = useQueryClient();
  const ba = r.beforeAfter;
  const [edit, setEdit] = useState(false);
  const [startsOn, setStartsOn] = useState(
    ba?.baseline?.starts_on ?? new Date().toISOString().slice(0, 10),
  );
  const [note, setNote] = useState(ba?.baseline?.note ?? "");
  const [ig, setIg] = useState(String(ba?.baseline?.followers?.instagram ?? ""));
  const [tt, setTt] = useState(String(ba?.baseline?.followers?.tiktok ?? ""));
  async function save() {
    try {
      const followers: Record<string, number> = {};
      if (ig) followers.instagram = Number(ig);
      if (tt) followers.tiktok = Number(tt);
      await saveFn({ data: { bureau, startsOn, note: note || undefined, followers } });
      toast.success("Fecha base guardada");
      setEdit(false);
      qc.invalidateQueries({ queryKey: ["social-analytics"] });
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  return (
    <Card
      title="Antes y después"
      right={
        admin && (
          <button onClick={() => setEdit((e) => !e)} className="text-sm font-semibold text-primary">
            {ba ? "Cambiar fecha base" : "Fijar fecha base"}
          </button>
        )
      }
    >
      {edit && (
        <div className="mb-4 grid gap-2 rounded-lg border p-3 text-sm sm:grid-cols-4">
          <label className="space-y-1">
            <span className="text-xs font-semibold text-muted-foreground">
              Inicio de la colaboración
            </span>
            <input
              type="date"
              value={startsOn}
              onChange={(e) => setStartsOn(e.target.value)}
              className="w-full rounded border px-2 py-1"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-muted-foreground">
              Seguidores IG ese día (opcional)
            </span>
            <input
              inputMode="numeric"
              value={ig}
              onChange={(e) => setIg(e.target.value.replace(/\D/g, ""))}
              className="w-full rounded border px-2 py-1"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-muted-foreground">
              Seguidores TikTok ese día (opcional)
            </span>
            <input
              inputMode="numeric"
              value={tt}
              onChange={(e) => setTt(e.target.value.replace(/\D/g, ""))}
              className="w-full rounded border px-2 py-1"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-muted-foreground">Nota</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              className="w-full rounded border px-2 py-1"
            />
          </label>
          <button
            onClick={save}
            className="rounded bg-primary px-3 py-1.5 font-semibold text-primary-foreground sm:col-span-4 sm:justify-self-start"
          >
            Guardar
          </button>
        </div>
      )}
      {!ba ? (
        <p className="text-sm text-muted-foreground">
          {admin
            ? "Fija la fecha en que empezó la colaboración para comparar el rendimiento de antes y después."
            : "Administración aún no ha fijado la fecha de inicio de tu colaboración."}
        </p>
      ) : (
        <>
          <p className="mb-3 text-sm">
            Fecha base: <b>{date(ba.baseline!.starts_on + "T12:00:00Z")}</b>
            {ba.baseline?.note ? ` · ${ba.baseline.note}` : ""}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-muted-foreground">
                  <th className="py-1"></th>
                  <th>Antes</th>
                  <th>Después</th>
                  <th>Cambio</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                <tr>
                  <td className="py-2 font-semibold">Vídeos</td>
                  <td>{ba.before.videos}</td>
                  <td>{ba.after.videos}</td>
                  <td></td>
                </tr>
                <tr>
                  <td className="py-2 font-semibold">Reproducciones totales</td>
                  <td>{n(ba.before.views)}</td>
                  <td>{n(ba.after.views)}</td>
                  <td></td>
                </tr>
                <tr>
                  <td className="py-2 font-semibold">Media por vídeo</td>
                  <td>{n(ba.before.avgViews)}</td>
                  <td>{n(ba.after.avgViews)}</td>
                  <td>
                    <Delta v={ba.change.avgViews} />
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-semibold">Interacción</td>
                  <td>{pct(ba.before.engagementRate)}</td>
                  <td>{pct(ba.after.engagementRate)}</td>
                  <td>
                    <Delta v={ba.change.engagementRate} />
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-semibold">Me gusta</td>
                  <td>{n(ba.before.likes)}</td>
                  <td>{n(ba.after.likes)}</td>
                  <td></td>
                </tr>
                <tr>
                  <td className="py-2 font-semibold">Compartidos</td>
                  <td>{n(ba.before.shares)}</td>
                  <td>{n(ba.after.shares)}</td>
                  <td></td>
                </tr>
                {ba.followers.map((f) => {
                  const before = f.manual ?? (f.atBase?.exact ? f.atBase.followers : null);
                  return (
                    <tr key={f.platform}>
                      <td className="py-2 font-semibold">Seguidores {PLATFORM[f.platform]}</td>
                      <td>
                        {n(before)}
                        {f.manual == null && f.atBase && !f.atBase.exact && (
                          <span className="text-xs text-muted-foreground">
                            {" "}
                            (sin lectura ese día)
                          </span>
                        )}
                      </td>
                      <td>{n(f.now?.followers)}</td>
                      <td>
                        {before != null && f.now ? (
                          <b
                            className={
                              f.now.followers - before >= 0 ? "text-green-700" : "text-red-700"
                            }
                          >
                            {f.now.followers - before >= 0 ? "+" : ""}
                            {n(f.now.followers - before)}
                          </b>
                        ) : (
                          ""
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            «Antes» son los vídeos publicados antes de la fecha base y «después» los publicados
            desde entonces. Los seguidores son de toda la cuenta de DelDeporte.
          </p>
        </>
      )}
    </Card>
  );
}

function Delta({ v }: { v: number | null }) {
  if (v == null) return null;
  return (
    <b className={v >= 0 ? "text-green-700" : "text-red-700"}>
      {v >= 0 ? "+" : ""}
      {v.toFixed(0)} %
    </b>
  );
}

function Evolution({ r }: { r: Report }) {
  const data = useMemo(() => {
    const pts: { day: string; views?: number; estimate?: number }[] = r.series.map((p) => ({
      day: p.day,
      views: p.views,
    }));
    const p = r.projection;
    if (p) {
      const last = r.series[r.series.length - 1];
      pts[pts.length - 1].estimate = last.views;
      const base = Date.parse(last.day);
      for (const d of [30, 60, 90])
        pts.push({
          day: new Date(base + d * 86400000).toISOString().slice(0, 10),
          estimate: Math.round(last.views + p.perDay * d),
        });
    }
    return pts;
  }, [r]);
  return (
    <div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#098926" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#098926" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis
              dataKey="day"
              tickFormatter={(d) =>
                new Date(d).toLocaleDateString("es-ES", { day: "numeric", month: "short" })
              }
              fontSize={11}
              minTickGap={24}
            />
            <YAxis tickFormatter={(v) => compact(v)} fontSize={11} width={48} />
            <Tooltip
              formatter={(v: number, k) => [
                n(v),
                k === "views" ? "Reproducciones acumuladas" : "Estimación",
              ]}
              labelFormatter={(d) => date(d as string)}
            />
            <Area
              type="monotone"
              dataKey="views"
              stroke="#098926"
              strokeWidth={2}
              fill="url(#g)"
              connectNulls
            />
            <Area
              type="monotone"
              dataKey="estimate"
              stroke="#DE9300"
              strokeDasharray="6 4"
              strokeWidth={2}
              fill="none"
              connectNulls
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {r.projection ? (
        <p className="mt-2 flex items-start gap-1 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            <b className="text-amber-700">Estimación</b> (línea discontinua, no es un dato real): si
            sigue el ritmo de los últimos {r.projection.basedOnDays} días (~
            {compact(r.projection.perDay)} reproducciones al día), llegaría a{" "}
            {compact(r.projection.d30)} en 30 días, {compact(r.projection.d60)} en 60 y{" "}
            {compact(r.projection.d90)} en 90.
          </span>
        </p>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">
          La proyección a 30, 60 y 90 días aparece con al menos 7 días de lecturas.
        </p>
      )}
    </div>
  );
}

function Bars({ rows }: { rows: { label: string; value: number; note?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="text-sm text-muted-foreground">Sin datos suficientes.</p>;
  return (
    <ul className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.label} className="text-xs">
          <div className="flex justify-between gap-2">
            <span className="font-semibold capitalize">{r.label}</span>
            <span className="tabular-nums">
              {compact(r.value)} <span className="text-muted-foreground">{r.note}</span>
            </span>
          </div>
          <div className="mt-0.5 h-2 rounded bg-secondary">
            <div
              className="h-full rounded bg-primary"
              style={{ width: `${(r.value / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function VideoRow({ v, i }: { v: V; i: number }) {
  return (
    <li className="flex items-center gap-3">
      <span className="w-5 text-center font-display text-xl text-muted-foreground">{i + 1}</span>
      {v.thumb ? (
        <img
          src={v.thumb}
          alt=""
          className="h-14 w-10 shrink-0 rounded object-cover"
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      ) : (
        <div className="h-14 w-10 shrink-0 rounded bg-secondary" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">
          {v.title || v.caption.split("\n")[0] || "Sin texto"}
        </p>
        <p className="text-xs text-muted-foreground">
          {PLATFORM[v.platform]} · {date(v.published_at)}
          {v.gain7d ? ` · +${compact(v.gain7d)} esta semana` : ""}
        </p>
      </div>
      <div className="text-right">
        <p className="font-display text-xl leading-none tabular-nums">{compact(v.views)}</p>
        <p className="text-[11px] text-muted-foreground">{pct(v.engagement)} interacción</p>
      </div>
      {v.permalink && (
        <a href={v.permalink} target="_blank" rel="noreferrer" aria-label="Abrir">
          <ExternalLink className="h-4 w-4 text-muted-foreground" />
        </a>
      )}
    </li>
  );
}

type SortKey = "published_at" | "views" | "engagement" | "likes" | "shares" | "gain7d";
function VideoTable({ videos }: { videos: V[] }) {
  const [sort, setSort] = useState<SortKey>("published_at");
  const [open, setOpen] = useState<string | null>(null);
  const rows = useMemo(
    () =>
      [...videos].sort((a, b) =>
        sort === "published_at"
          ? Date.parse(b.published_at) - Date.parse(a.published_at)
          : ((b[sort] as number | null) ?? -1) - ((a[sort] as number | null) ?? -1),
      ),
    [videos, sort],
  );
  const th = (k: SortKey, l: string) => (
    <th
      className="cursor-pointer whitespace-nowrap px-2 py-1 hover:text-foreground"
      onClick={() => setSort(k)}
    >
      {l}
      {sort === k ? " ↓" : ""}
    </th>
  );
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-sm">
        <thead>
          <tr className="text-left text-xs uppercase text-muted-foreground">
            <th className="px-2 py-1">Vídeo</th>
            {th("published_at", "Fecha")}
            {th("views", "Reprod.")}
            {th("gain7d", "7 días")}
            <th className="px-2">Alcance</th>
            {th("likes", "Me gusta")}
            <th className="px-2">Coment.</th>
            {th("shares", "Compart.")}
            <th className="px-2">Guard.</th>
            <th className="px-2">T. medio</th>
            {th("engagement", "Interac.")}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((v) => (
            <Fragment key={v.id}>
              <tr
                className="cursor-pointer hover:bg-secondary/50"
                onClick={() => setOpen(open === v.id ? null : v.id)}
              >
                <td className="max-w-[260px] px-2 py-2">
                  <span className="mr-1 rounded bg-secondary px-1 text-[10px] font-bold">
                    {v.platform === "instagram" ? "IG" : "TT"}
                  </span>
                  <span className="truncate">
                    {v.title || v.caption.split("\n")[0] || "Sin texto"}
                  </span>
                </td>
                <td className="whitespace-nowrap px-2">{date(v.published_at)}</td>
                <td className="px-2 font-semibold tabular-nums">{n(v.views)}</td>
                <td className="px-2 tabular-nums">
                  {v.gain7d != null ? "+" + compact(v.gain7d) : "—"}
                </td>
                <td className="px-2 tabular-nums">{compact(v.reach)}</td>
                <td className="px-2 tabular-nums">{compact(v.likes)}</td>
                <td className="px-2 tabular-nums">{compact(v.comments)}</td>
                <td className="px-2 tabular-nums">{compact(v.shares)}</td>
                <td className="px-2 tabular-nums">{compact(v.saves)}</td>
                <td className="px-2 tabular-nums">
                  {secs(v.avg_watch_ms)}
                  {v.watched != null && (
                    <span className="text-xs text-muted-foreground"> ({pct(v.watched)})</span>
                  )}
                </td>
                <td className="px-2 tabular-nums">{pct(v.engagement)}</td>
              </tr>
              {open === v.id && (
                <tr>
                  <td colSpan={11} className="bg-secondary/30 p-3">
                    <VideoDetail v={v} />
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function VideoDetail({ v }: { v: V }) {
  return (
    <div className="flex flex-wrap gap-4 text-xs">
      {v.thumb && (
        <img
          src={v.thumb}
          alt=""
          className="h-40 w-24 rounded object-cover"
          referrerPolicy="no-referrer"
        />
      )}
      <div className="min-w-0 max-w-xl flex-1 space-y-1">
        <p className="whitespace-pre-line">{v.caption || "Sin texto"}</p>
        <p className="text-muted-foreground">
          Publicado el {new Date(v.published_at).toLocaleString("es-ES")} ·{" "}
          {v.origin === "imported" ? "vinculado desde la cuenta" : "publicado desde DelDeporte"} ·
          última lectura{" "}
          {v.checked_at ? new Date(v.checked_at).toLocaleString("es-ES") : "pendiente"}
        </p>
        {v.duration_s != null && (
          <p>
            Duración: {v.duration_s} s
            {v.watched != null && ` · se ve de media el ${pct(v.watched)}`}
          </p>
        )}
        {v.total_watch_ms != null && <p>Tiempo total visto: {hours(v.total_watch_ms)}</p>}
        {v.permalink && (
          <a
            href={v.permalink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-primary"
          >
            Abrir en {PLATFORM[v.platform]} <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </div>
  );
}

function Importer({ bureau }: { bureau: string | null }) {
  const listFn = useServerFn(socialImportable);
  const claimFn = useServerFn(socialClaim);
  const accessFn = useServerFn(socialStatsAccess);
  const access = useQuery({ queryKey: ["social-stats-access"], queryFn: () => accessFn() });
  const qc = useQueryClient();
  const [platform, setPlatform] = useState<"instagram" | "tiktok" | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState<string>(bureau ?? "");
  const list = useQuery({
    queryKey: ["social-importable", platform],
    queryFn: () => listFn({ data: { platform: platform! } }),
    enabled: !!platform,
  });
  async function claim() {
    try {
      const items = (list.data ?? []).filter((m) => sel.has(m.id));
      const r = await claimFn({ data: { platform: platform!, bureau: target || null, items } });
      toast.success(
        `${r.claimed} publicaciones vinculadas. Sus cifras se leerán en los próximos minutos.`,
      );
      setSel(new Set());
      qc.invalidateQueries({ queryKey: ["social-importable"] });
      qc.invalidateQueries({ queryKey: ["social-analytics"] });
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  return (
    <Card
      title="Vincular vídeos ya publicados"
      right={<Link2 className="h-5 w-5 text-muted-foreground" />}
    >
      <p className="mb-3 text-sm text-muted-foreground">
        Los vídeos subidos a mano en la app de Instagram o TikTok no están en el panel. Vincúlalos a
        un corresponsal para medirlos y que cuenten en su antes y después. No se vuelven a publicar.
      </p>
      <div className="mb-3 flex flex-wrap gap-2">
        {(["instagram", "tiktok"] as const).map((p) => (
          <button
            key={p}
            onClick={() => (setPlatform(p), setSel(new Set()))}
            className={
              "rounded-md border px-3 py-1.5 text-sm font-semibold " +
              (platform === p ? "border-primary bg-primary text-primary-foreground" : "")
            }
          >
            {PLATFORM[p]}
          </button>
        ))}
        <select
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          className="rounded-md border bg-background px-2 py-1.5 text-sm"
        >
          <option value="">Sin corresponsal</option>
          {access.data?.bureaus.map((b) => (
            <option key={b.slug} value={b.slug}>
              {b.name}
            </option>
          ))}
        </select>
        {sel.size > 0 && (
          <button
            onClick={claim}
            className="rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground"
          >
            Vincular {sel.size}
          </button>
        )}
      </div>
      {list.isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
      {list.error && <p className="text-sm text-red-700">{(list.error as Error).message}</p>}
      {list.data && (
        <div className="grid max-h-[480px] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-4 lg:grid-cols-6">
          {list.data.map((m) => (
            <label
              key={m.id}
              className={
                "cursor-pointer rounded-lg border p-1.5 text-[11px] " +
                (sel.has(m.id) ? "border-primary ring-2 ring-primary" : "")
              }
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={sel.has(m.id)}
                onChange={(e) =>
                  setSel((s) => {
                    const x = new Set(s);
                    if (e.target.checked) x.add(m.id);
                    else x.delete(m.id);
                    return x;
                  })
                }
              />
              {m.thumb ? (
                <img
                  src={m.thumb}
                  alt=""
                  className="aspect-[9/16] w-full rounded object-cover"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="aspect-[9/16] rounded bg-secondary" />
              )}
              <p className="mt-1 line-clamp-2">{m.caption || "Sin texto"}</p>
              <p className="text-muted-foreground">{date(m.published_at)}</p>
            </label>
          ))}
          {!list.data.length && (
            <p className="col-span-full text-sm text-muted-foreground">
              No hay publicaciones sin vincular.
            </p>
          )}
        </div>
      )}
    </Card>
  );
}

// ── Exportación ──────────────────────────────────────────────────────────────

function videoRows(r: Report) {
  return r.videos.map((v) => ({
    Red: PLATFORM[v.platform],
    Fecha: v.published_at.slice(0, 10),
    Título: v.title || v.caption.split("\n")[0],
    Reproducciones: v.views,
    "Reprod. 7 días": v.gain7d,
    Alcance: v.reach,
    "Me gusta": v.likes,
    Comentarios: v.comments,
    Compartidos: v.shares,
    Guardados: v.saves,
    "Tiempo medio (s)": v.avg_watch_ms != null ? v.avg_watch_ms / 1000 : null,
    "Interacción (%)": v.engagement,
    Enlace: v.permalink,
  }));
}

function exportCsv(r: Report, name: string) {
  const blob = new Blob([toCsv(videoRows(r))], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `DelDeporte-redes-${name.replace(/\W+/g, "-")}-${r.at.slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function exportPdf(r: Report, name: string) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF();
  doc.setFillColor(2, 43, 99);
  doc.rect(0, 0, 210, 34, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text("DELDEPORTE.COM · Informe de redes", 14, 15);
  doc.setFontSize(11);
  doc.text(`${name} · ${date(r.filters.from)} – ${date(r.filters.to)}`, 14, 25);
  doc.setTextColor(14, 18, 23);
  const t = r.totals;
  autoTable(doc, {
    startY: 42,
    head: [["Métrica", "Periodo", "Cambio vs anterior"]],
    body: [
      ["Vídeos publicados", String(t.videos), ""],
      [
        "Reproducciones",
        n(t.views),
        r.compare.change.views != null ? `${r.compare.change.views.toFixed(0)} %` : "—",
      ],
      [
        "Media por vídeo",
        n(t.avgViews),
        r.compare.change.avgViews != null ? `${r.compare.change.avgViews.toFixed(0)} %` : "—",
      ],
      ["Interacción", pct(t.engagementRate), ""],
      ["Alcance (Instagram)", n(t.reach), ""],
      [
        "Me gusta / Comentarios / Compartidos",
        `${n(t.likes)} / ${n(t.comments)} / ${n(t.shares)}`,
        "",
      ],
      ["Guardados (Instagram)", n(t.saves), ""],
      ["Tiempo medio visto (reels)", secs(t.avg_watch_ms), ""],
      ["Histórico total de reproducciones", n(r.allTime.views), `${r.allTime.videos} vídeos`],
    ],
    headStyles: { fillColor: [9, 137, 38] },
  });
  let y = (doc as any).lastAutoTable.finalY + 8;
  const ba = r.beforeAfter;
  if (ba) {
    doc.setFontSize(13);
    doc.text(`Antes y después (fecha base ${date(ba.baseline!.starts_on + "T12:00:00Z")})`, 14, y);
    autoTable(doc, {
      startY: y + 3,
      head: [["", "Antes", "Después", "Cambio"]],
      body: [
        ["Vídeos", String(ba.before.videos), String(ba.after.videos), ""],
        ["Reproducciones", n(ba.before.views), n(ba.after.views), ""],
        [
          "Media por vídeo",
          n(ba.before.avgViews),
          n(ba.after.avgViews),
          ba.change.avgViews != null ? `${ba.change.avgViews.toFixed(0)} %` : "—",
        ],
        [
          "Interacción",
          pct(ba.before.engagementRate),
          pct(ba.after.engagementRate),
          ba.change.engagementRate != null ? `${ba.change.engagementRate.toFixed(0)} %` : "—",
        ],
        ...ba.followers.map((f) => {
          const before = f.manual ?? (f.atBase?.exact ? f.atBase.followers : null);
          return [
            `Seguidores ${PLATFORM[f.platform]} (cuenta)`,
            n(before),
            n(f.now?.followers),
            before != null && f.now ? n(f.now.followers - before) : "—",
          ];
        }),
      ],
      headStyles: { fillColor: [2, 43, 99] },
    });
    y = (doc as any).lastAutoTable.finalY + 8;
  }
  if (r.projection) {
    doc.setFontSize(10);
    doc.text(
      `ESTIMACIÓN (no es un dato real): al ritmo de los últimos ${r.projection.basedOnDays} días, ${n(r.projection.d30)} reproducciones acumuladas en 30 días, ${n(r.projection.d60)} en 60 y ${n(r.projection.d90)} en 90.`,
      14,
      y,
      { maxWidth: 182 },
    );
    y += 12;
  }
  autoTable(doc, {
    startY: y,
    head: [["Red", "Fecha", "Vídeo", "Reprod.", "Me gusta", "Coment.", "Compart.", "Interac."]],
    body: [...r.videos]
      .sort((a, b) => (b.views ?? 0) - (a.views ?? 0))
      .slice(0, 40)
      .map((v) => [
        PLATFORM[v.platform],
        v.published_at.slice(0, 10),
        (v.title || v.caption.split("\n")[0] || "").slice(0, 48),
        n(v.views),
        n(v.likes),
        n(v.comments),
        n(v.shares),
        pct(v.engagement),
      ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [9, 137, 38] },
  });
  y = (doc as any).lastAutoTable.finalY + 8;
  doc.setFontSize(8);
  doc.text(
    `Fuente: APIs oficiales de Instagram y TikTok, leídas por DelDeporte cada 15 minutos. Métricas no disponibles se muestran como «—». Generado el ${new Date(r.at).toLocaleString("es-ES")}.`,
    14,
    Math.min(y, 285),
    { maxWidth: 182 },
  );
  doc.save(`DelDeporte-redes-${name.replace(/\W+/g, "-")}-${r.at.slice(0, 10)}.pdf`);
}
