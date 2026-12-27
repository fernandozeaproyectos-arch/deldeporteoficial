import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { YouTubeIcon } from "@/components/radar/Radar";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { CATEGORY_MAP } from "@/lib/categories";
import { allowed } from "@/lib/editorial-access";
import { FOOTBALL_REGIONS } from "@/lib/football-region";
import { clock, pacificDay, RADAR_KINDS, RADAR_SPORTS, RADAR_TOPICS, watchUrl, type ChannelKind, type RadarSport, type RadarTopic } from "@/lib/radar";
import { RADAR_SUGGESTIONS, RADAR_UNCONFIRMED } from "@/lib/radar-sources";
import { ctr, type Total } from "@/lib/radar-report";
import {
  addRadarChannel, decideRadarVideos, radarAdmin, radarReport, runRadar, saveRadarChannel, saveRadarSettings,
  type AdminChannel, type AdminVideo,
} from "@/lib/radar.functions";

export const Route = createFileRoute("/_authenticated/admin/radar")({ component: RadarAdmin });

const button = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md border px-3 text-sm font-semibold hover:bg-secondary disabled:opacity-50";
const main = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:brightness-110 disabled:opacity-50";
const field = "min-h-10 w-full rounded-md border bg-background px-3 text-sm";
const box = "rounded-lg border bg-background p-4";
const STATES = { pending: "Por revisar", published: "Publicados", rejected: "Rechazados", withdrawn: "Retirados" } as const;
const CHANNEL_STATES = { pending: "Pendiente de verificar", active: "Activa", paused: "En pausa", blocked: "Bloqueada" } as const;
const when = (iso: string | null) => (iso ? new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "Nunca");
const list = (text: string) => [...new Set(text.split(/[,\n]/).map((x) => x.trim()).filter((x) => x.length > 1))];
type Act = (work: () => Promise<unknown>, done: string) => Promise<boolean>;

function RadarAdmin() {
  const { roles } = useCurrentUser();
  const sources = allowed(roles, "radarSources");
  const client = useQueryClient();
  const [tab, setTab] = useState<"videos" | "fuentes" | "estadisticas" | "ajustes">("videos");
  const [status, setStatus] = useState<keyof typeof STATES>("pending");
  const [channel, setChannel] = useState("");
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["radar-admin", status, channel],
    queryFn: () => radarAdmin({ data: { status, ...(channel ? { channel } : {}) } }),
    placeholderData: (old) => old,
  });
  const act: Act = async (work, done) => {
    setBusy(true);
    setMessage(null);
    try {
      await work();
      await client.invalidateQueries({ queryKey: ["radar-admin"] });
      setMessage({ text: done, bad: false });
      return true;
    } catch (error) {
      setMessage({ text: (error as Error).message || "No se pudo completar la acción", bad: true });
      return false;
    } finally {
      setBusy(false);
    }
  };
  if (isPending) return <p className="p-6 text-sm text-muted-foreground">Cargando…</p>;
  if (isError) return <div className="p-6"><p>No se pudo cargar Radar Deportivo.</p><button className={button + " mt-3"} onClick={() => refetch()}>Reintentar</button></div>;

  const heading = (
    <header>
      <h1 className="text-2xl font-bold">Radar Deportivo</h1>
      <p className="mt-1 text-sm text-muted-foreground">Videos de canales aprobados que enlazan a YouTube. Nunca se descargan ni se reproducen aquí.</p>
    </header>
  );
  if (!data.installed)
    return <div className="space-y-4 p-4 sm:p-6">{heading}<p role="status" className={box}>Falta instalar las tablas de Radar Deportivo en la base de datos. El sitio público no se ve afectado.</p></div>;

  const { settings } = data;
  const used = data.quota.find((q) => q.day === pacificDay(Date.now()))?.units ?? 0;
  const names = new Map(data.channels.map((c) => [c.id, c.title]));
  return (
    <div className="space-y-5 p-4 sm:p-6">
      {heading}
      <section aria-label="Estado de la automatización" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Info label="Automatización" value={!data.key ? "Falta la clave de YouTube" : settings.enabled ? "Activada" : "Desactivada"} note={"Última revisión: " + when(settings.last_run_at)} />
        <Info label="Consultas hoy" value={`${used.toLocaleString("es-MX")} de ${settings.unit_cap.toLocaleString("es-MX")}`} note="Tope propio. La cuota gratuita de YouTube es de 10,000 al día." />
        <Info label="Por revisar" value={String(data.waiting)} note="Videos esperando una decisión" />
        <Info label="Fuentes activas" value={String(data.channels.filter((c) => c.status === "active").length)} note={`${data.channels.filter((c) => c.status === "pending").length} pendientes de verificar`} />
      </section>
      {settings.last_error && <p role="status" className="rounded-lg border border-[#DE9300] bg-[#DE9300]/10 p-3 text-sm">Último aviso: {settings.last_error}</p>}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Apartados de Radar Deportivo">
        {([["videos", "Videos"], ["fuentes", "Fuentes"], ["estadisticas", "Estadísticas"], ...(sources ? [["ajustes", "Ajustes"]] : [])] as [typeof tab, string][]).map(([key, name]) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)} className={tab === key ? main : button}>{name}</button>
        ))}
        {sources && <button type="button" disabled={busy || !data.key} className={button + " sm:ml-auto"} onClick={() => act(async () => {
          const r = await runRadar();
          if (!r.ok) throw new Error(("error" in r && r.error) || r.result);
        }, "Revisión terminada")}>Revisar ahora</button>}
      </div>
      <p role={message?.bad ? "alert" : "status"} className={message ? `rounded-md p-3 text-sm ${message.bad ? "bg-[#B42318]/10 text-[#B42318]" : "bg-primary/10 text-primary"}` : "sr-only"}>{message?.text}</p>

      {tab === "videos" && (
        <section aria-label="Videos" className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <select aria-label="Estado de los videos" className={field + " sm:w-auto"} value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              {Object.entries(STATES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select aria-label="Fuente" className={field + " sm:w-auto"} value={channel} onChange={(e) => setChannel(e.target.value)}>
              <option value="">Todas las fuentes</option>
              {data.channels.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
          {data.videos.length === 0 && <p className={box + " text-sm text-muted-foreground"}>No hay videos en este estado.</p>}
          <ul className="space-y-3">{data.videos.map((v) => <VideoRow key={v.video_id} video={v} channel={names.get(v.channel) ?? ""} act={act} busy={busy} />)}</ul>
        </section>
      )}
      {tab === "fuentes" && <Sources channels={data.channels} canEdit={sources} hasKey={data.key} act={act} busy={busy} />}
      {tab === "estadisticas" && <Report />}
      {tab === "ajustes" && sources && <Settings key={JSON.stringify(settings.exclude) + settings.unit_cap} settings={settings} act={act} busy={busy} />}
    </div>
  );
}

const Info = ({ label, value, note }: { label: string; value: string; note: string }) => (
  <div className={box}><p className="text-xs font-semibold text-muted-foreground">{label}</p><p className="mt-1 text-lg font-bold">{value}</p><p className="mt-1 text-xs text-muted-foreground">{note}</p></div>
);

function VideoRow({ video: v, channel, act, busy }: { video: AdminVideo; channel: string; act: Act; busy: boolean }) {
  const [labels, setLabels] = useState({ sport: v.sport, competition: v.competition, topic: v.topic });
  const changed = labels.sport !== v.sport || labels.competition !== v.competition || labels.topic !== v.topic;
  // Labels changed on the card are saved with the decision, never dropped.
  const decide = (status: "published" | "rejected" | "withdrawn", done: string) => act(() => decideRadarVideos({ data: { ids: [v.video_id], status, ...(changed ? { labels: labels as never } : {}) } }), done);
  const featured = !!v.featured_until && Date.parse(v.featured_until) > Date.now();
  return (
    <li className={box + " grid gap-4 md:grid-cols-[200px_1fr]"}>
      {v.thumb ? <img src={v.thumb} alt="" width={320} height={180} loading="lazy" referrerPolicy="no-referrer" className="aspect-video w-full rounded object-contain" /> : <span className="flex aspect-video items-center justify-center rounded bg-secondary text-xs">Sin miniatura</span>}
      <div className="min-w-0">
        <h2 className="font-semibold leading-snug [overflow-wrap:anywhere]">{v.title ?? "Ya no está disponible en YouTube"}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{channel} · {when(v.published_at)}{v.duration_s ? " · " + clock(v.duration_s) : ""}{v.kind === "short" ? " · Short" : v.kind === "live" ? " · En vivo" : v.kind === "upcoming" ? " · Próximo directo" : ""}{v.restricted ? " · Con restricción por país" : ""}{featured ? " · Destacado" : ""}</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <Pick label="Deporte" value={labels.sport} onChange={(x) => setLabels({ ...labels, sport: x as RadarSport })} options={RADAR_SPORTS.map((s) => [s, CATEGORY_MAP[s].short])} />
          {labels.sport === "futbol" && <Pick label="Competición o país" value={labels.competition ?? ""} onChange={(x) => setLabels({ ...labels, competition: x || null })} options={[["", "Sin etiqueta"], ...FOOTBALL_REGIONS.map((r) => [r.slug, r.name] as [string, string])]} />}
          <Pick label="Tema" value={labels.topic} onChange={(x) => setLabels({ ...labels, topic: x as RadarTopic })} options={Object.entries(RADAR_TOPICS)} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {v.available && v.status !== "published" && <button type="button" disabled={busy} className={main} onClick={() => decide("published", "Video publicado")}>Aprobar</button>}
          {v.status === "pending" && <button type="button" disabled={busy} className={button} onClick={() => decide("rejected", "Video rechazado")}>Rechazar</button>}
          {v.status === "published" && <button type="button" disabled={busy} className={button + " border-[#B42318]/40 text-[#B42318]"} onClick={() => decide("withdrawn", "Video retirado")}>Retirar ahora</button>}
          {v.status === "published" && v.available && <button type="button" disabled={busy} className={button} onClick={() => act(() => decideRadarVideos({ data: { ids: [v.video_id], featureHours: featured ? 0 : 24 } }), featured ? "Ya no está destacado" : "Destacado durante 24 horas")}>{featured ? "Quitar destacado" : "Destacar 24 h"}</button>}
          {changed && <button type="button" disabled={busy} className={button} onClick={() => act(() => decideRadarVideos({ data: { ids: [v.video_id], labels: labels as never } }), "Etiquetas guardadas")}>Guardar etiquetas</button>}
          <a className={button} href={watchUrl(v.video_id)} target="_blank" rel="noopener noreferrer"><YouTubeIcon className="h-3" /> Ver en YouTube</a>
        </div>
      </div>
    </li>
  );
}

const Pick = ({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) => (
  <label className="grid gap-1 text-xs font-semibold text-muted-foreground">{label}
    <select className={field + " font-normal text-foreground"} value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select>
  </label>
);

const blank = { input: "", kind: "medio" as ChannelKind, sport: "futbol" as RadarSport, lang: "es" as "es" | "en" | "otro", note: "" };
function Sources({ channels, canEdit, hasKey, act, busy }: { channels: AdminChannel[]; canEdit: boolean; hasKey: boolean; act: Act; busy: boolean }) {
  const [form, setForm] = useState(blank);
  async function add(event: FormEvent) {
    event.preventDefault();
    if (await act(() => addRadarChannel({ data: { ...form, note: form.note || undefined } }), "Fuente añadida. Falta confirmar su identidad.")) setForm(blank);
  }
  return (
    <section aria-label="Fuentes" className="space-y-4">
      {canEdit && (
        <form onSubmit={add} className={box + " space-y-3"}>
          <h2 className="font-bold">Añadir un canal</h2>
          <Field label="Dirección del canal, @usuario o identificador"><input required className={field} value={form.input} onChange={(e) => setForm({ ...form, input: e.target.value })} placeholder="https://www.youtube.com/@canal" /></Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Pick label="Tipo" value={form.kind} onChange={(x) => setForm({ ...form, kind: x as ChannelKind })} options={Object.entries(RADAR_KINDS)} />
            <Pick label="Deporte principal" value={form.sport} onChange={(x) => setForm({ ...form, sport: x as RadarSport })} options={RADAR_SPORTS.map((s) => [s, CATEGORY_MAP[s].short])} />
            <Pick label="Idioma" value={form.lang} onChange={(x) => setForm({ ...form, lang: x as "es" })} options={[["es", "Español"], ["en", "Inglés"], ["otro", "Otro"]]} />
          </div>
          <Field label="Cómo sabes que es el canal auténtico (opcional ahora)"><input className={field} maxLength={300} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
          <button className={main} disabled={busy || !hasKey}>Buscar y añadir</button>
          {!hasKey && <p className="text-sm text-muted-foreground">Primero hay que guardar la clave de la API de YouTube.</p>}
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-primary">Sugerencias enlazadas desde sitios oficiales</summary>
            <div className="mt-3 flex flex-wrap gap-2">
              {RADAR_SUGGESTIONS.map((s) => <button key={s.name} type="button" className={button} onClick={() => setForm({ input: s.input, kind: s.kind, sport: s.sport, lang: s.lang, note: "Enlazado desde " + s.site })}>{s.name}</button>)}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Sin confirmar todavía; búscalos y verifícalos a mano: {RADAR_UNCONFIRMED.join(", ")}.</p>
          </details>
        </form>
      )}
      {channels.length === 0 && <p className={box + " text-sm text-muted-foreground"}>Todavía no hay fuentes.</p>}
      {channels.map((c) => <Source key={c.id + c.status + c.verified_at + c.auto_publish} channel={c} canEdit={canEdit} act={act} busy={busy} />)}
    </section>
  );
}

function Source({ channel: c, canEdit, act, busy }: { channel: AdminChannel; canEdit: boolean; act: Act; busy: boolean }) {
  const [f, setF] = useState({ kind: c.kind, sport: c.sport, priority: c.priority, daily_limit: c.daily_limit, shorts: c.shorts, auto_publish: c.auto_publish, exclude: c.exclude.join(", ") });
  const [note, setNote] = useState(c.identity_note ?? "");
  const save = (patch: Record<string, unknown>, done: string) => act(() => saveRadarChannel({ data: { id: c.id, patch } }), done);
  return (
    <article className={box}>
      <div className="flex flex-wrap items-center gap-3">
        {c.thumb && <img src={c.thumb} alt="" width={40} height={40} referrerPolicy="no-referrer" className="size-10 rounded-full" />}
        <div className="min-w-0 flex-1">
          <h2 className="font-bold [overflow-wrap:anywhere]">{c.title}</h2>
          <p className="text-xs text-muted-foreground">{[c.handle, RADAR_KINDS[c.kind], CATEGORY_MAP[c.sport].short].filter(Boolean).join(" · ")}</p>
        </div>
        <span className={`rounded px-2 py-1 text-xs font-bold ${c.status === "active" ? "bg-primary/10 text-primary" : "bg-secondary"}`}>{CHANNEL_STATES[c.status]}{c.auto_publish ? " · publica sola" : ""}</span>
        <a className={button} href={"https://www.youtube.com/channel/" + c.channel_id} target="_blank" rel="noopener noreferrer">Abrir canal <ExternalLink className="size-3.5" aria-hidden="true" /></a>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Última consulta: {when(c.last_checked_at)} · Último video: {when(c.last_video_at)}{c.last_error ? " · Aviso: " + c.last_error : ""}</p>
      {!c.verified_at && canEdit && c.status !== "blocked" && (
        <div className="mt-3 rounded-md bg-secondary p-3">
          <Field label="Abre el canal y anota cómo comprobaste que es auténtico"><input className={field} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Enlazado desde su sitio oficial…" /></Field>
          <button type="button" disabled={busy || note.trim().length < 5} className={main + " mt-3"} onClick={() => save({ verified: true, identity_note: note, status: "active" }, "Identidad confirmada. La fuente ya está activa y sus videos pasarán por revisión.")}>Confirmar identidad y activar</button>
        </div>
      )}
      {c.verified_at && <p className="mt-2 text-xs">Identidad confirmada el {when(c.verified_at)}: {c.identity_note}</p>}
      {canEdit && (
        <div className="mt-3 flex flex-wrap gap-2">
          {c.verified_at && c.status !== "active" && <button type="button" disabled={busy} className={main} onClick={() => save({ status: "active" }, "Fuente activada")}>Activar</button>}
          {c.status === "active" && <button type="button" disabled={busy} className={button} onClick={() => save({ status: "paused" }, "Fuente en pausa. Sus videos ya no se muestran.")}>Pausar</button>}
          {c.status !== "blocked" && <button type="button" disabled={busy} className={button + " border-[#B42318]/40 text-[#B42318]"} onClick={() => save({ status: "blocked" }, "Fuente bloqueada. Sus videos ya no se muestran.")}>Bloquear</button>}
        </div>
      )}
      {canEdit && c.status !== "blocked" && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-semibold text-primary">Ajustes de la fuente</summary>
          <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); void save({ ...f, exclude: list(f.exclude) }, "Ajustes guardados"); }}>
            <div className="grid gap-3 sm:grid-cols-4">
              <Pick label="Tipo" value={f.kind} onChange={(x) => setF({ ...f, kind: x as ChannelKind })} options={Object.entries(RADAR_KINDS)} />
              <Pick label="Deporte principal" value={f.sport} onChange={(x) => setF({ ...f, sport: x as RadarSport })} options={RADAR_SPORTS.map((s) => [s, CATEGORY_MAP[s].short])} />
              <Pick label="Prioridad" value={String(f.priority)} onChange={(x) => setF({ ...f, priority: Number(x) })} options={[["5", "Muy alta"], ["4", "Alta"], ["3", "Normal"], ["2", "Baja"], ["1", "Muy baja"]]} />
              <Field label="Máximo automático en 24 h"><input type="number" min={1} max={20} required className={field} value={f.daily_limit} onChange={(e) => setF({ ...f, daily_limit: Number(e.target.value) })} /></Field>
            </div>
            <Field label="Palabras que descartan un video, separadas por comas"><input className={field} value={f.exclude} onChange={(e) => setF({ ...f, exclude: e.target.value })} /></Field>
            <Check checked={f.shorts} onChange={(x) => setF({ ...f, shorts: x })}>Aceptar Shorts</Check>
            <Check checked={f.auto_publish} disabled={!c.verified_at || c.status !== "active"} onChange={(x) => setF({ ...f, auto_publish: x })}>Publicar sin revisión previa, hasta su máximo diario</Check>
            <button className={main} disabled={busy}>Guardar ajustes</button>
          </form>
        </details>
      )}
    </article>
  );
}
const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="grid gap-1 text-xs font-semibold text-muted-foreground">{label}<span className="font-normal text-foreground">{children}</span></label>;
const Check = ({ checked, onChange, disabled, children }: { checked: boolean; disabled?: boolean; onChange: (v: boolean) => void; children: ReactNode }) => (
  <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#098926]" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />{children}</label>
);

function Settings({ settings, act, busy }: { settings: { enabled: boolean; unit_cap: number; exclude: string[] }; act: Act; busy: boolean }) {
  const [cap, setCap] = useState(settings.unit_cap);
  const [exclude, setExclude] = useState(settings.exclude.join(", "));
  return (
    <section aria-label="Ajustes" className={box + " space-y-4"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-bold">Automatización</h2><p className="text-sm text-muted-foreground">Apagada, nadie consulta YouTube salvo que pulses «Revisar ahora».</p></div>
        <button type="button" disabled={busy} className={settings.enabled ? button : main} onClick={() => act(() => saveRadarSettings({ data: { enabled: !settings.enabled } }), settings.enabled ? "Automatización desactivada" : "Automatización activada")}>{settings.enabled ? "Desactivar" : "Activar"}</button>
      </div>
      <form className="space-y-3 border-t pt-4" onSubmit={(e) => { e.preventDefault(); void act(() => saveRadarSettings({ data: { unit_cap: cap, exclude: list(exclude) } }), "Ajustes guardados"); }}>
        <Field label="Tope de consultas al día (máximo 9,000)"><input type="number" min={0} max={9000} required className={field} value={cap} onChange={(e) => setCap(Number(e.target.value))} /></Field>
        <Field label="Palabras y temas excluidos en todas las fuentes, separados por comas"><textarea rows={3} className={field + " py-2"} value={exclude} onChange={(e) => setExclude(e.target.value)} placeholder="patrocinado, sorteo" /></Field>
        <button className={main} disabled={busy}>Guardar ajustes</button>
      </form>
    </section>
  );
}

const LINES: Record<string, string> = { originals: "DelDeporte Originals", radar: "Radar Deportivo", creadores: "Creadores Deportivos" };
const DEVICES: Record<string, string> = { movil: "Teléfono", tablet: "Tableta", escritorio: "Computadora" };
const region = (code: string) => { try { return code === "XX" ? "Sin dato" : (new Intl.DisplayNames("es", { type: "region" }).of(code) ?? code); } catch { return code; } };
function Report() {
  const [days, setDays] = useState<7 | 30 | 90>(7);
  const { data, isPending, isError } = useQuery({ queryKey: ["radar-report", days], queryFn: () => radarReport({ data: { days } }) });
  const top = Math.max(1, ...(data?.days ?? []).map((d) => d.clicks));
  return (
    <section aria-label="Estadísticas" className="space-y-4">
      <div className="flex flex-wrap gap-2">{([7, 30, 90] as const).map((d) => <button key={d} type="button" aria-pressed={days === d} className={days === d ? main : button} onClick={() => setDays(d)}>{d} días</button>)}</div>
      <p className="text-sm text-muted-foreground">Cuenta propia de DelDeporte: tarjetas vistas y pulsadas en este sitio. No son reproducciones de YouTube, y no incluye a quienes piden no ser medidos.</p>
      {isPending && <p className="text-sm">Cargando…</p>}
      {isError && <p role="alert" className="text-sm">No se pudieron cargar las estadísticas.</p>}
      {data && (data.lines.length === 0 ? <p className={box + " text-sm text-muted-foreground"}>Todavía no hay interacciones en este periodo.</p> : <>
        <Table title="Contenido propio y externo" rows={data.lines} name={(r) => LINES[r.key] ?? r.key} />
        <div className={box}>
          <h2 className="font-bold">Clics por día</h2>
          <ol className="mt-3 space-y-1.5">{data.days.map((d) => (
            <li key={d.key} className="grid grid-cols-[5.5rem_1fr_3rem] items-center gap-2 text-xs"><span>{d.key.slice(5).split("-").reverse().join("/")}</span><span className="h-3 rounded bg-secondary"><span className="block h-3 rounded bg-[#098926]" style={{ width: (d.clicks / top) * 100 + "%" }} /></span><span className="text-right font-semibold tabular-nums">{d.clicks}</span></li>
          ))}</ol>
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <Table title="Videos con más clics" rows={data.items} name={(r) => (r as Total & { name: string }).name} />
          <Table title="Canales con más clics" rows={data.channels} name={(r) => (r as Total & { name: string }).name} />
          <Table title="Deportes" rows={data.sports} name={(r) => CATEGORY_MAP[r.key as RadarSport]?.short ?? r.key} />
          <Table title="Dispositivos" rows={data.devices} name={(r) => DEVICES[r.key] ?? r.key} />
          <Table title="Países" rows={data.countries} name={(r) => region(r.key)} />
        </div>
      </>)}
    </section>
  );
}
function Table({ title, rows, name }: { title: string; rows: Total[]; name: (row: Total) => string }) {
  if (!rows.length) return null;
  return (
    <div className={box + " min-w-0"}>
      <h2 className="font-bold">{title}</h2>
      <table className="mt-2 w-full table-fixed text-sm">
        <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-1.5 font-semibold">Nombre</th><th className="w-16 text-right font-semibold">Vistas</th><th className="w-14 text-right font-semibold">Clics</th><th className="w-16 text-right font-semibold">CTR</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.key} className="border-b last:border-0"><td className="py-2 pr-2 [overflow-wrap:anywhere]">{name(r)}</td><td className="text-right tabular-nums">{r.impressions}</td><td className="text-right tabular-nums">{r.clicks}</td><td className="text-right tabular-nums">{ctr(r) === null ? "–" : (ctr(r)! * 100).toFixed(1) + " %"}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
