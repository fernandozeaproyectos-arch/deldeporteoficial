import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { ExternalLink, RefreshCw, Trash2, Eye, EyeOff } from "lucide-react";
import { uploadArticleImage } from "@/lib/admin.functions";
import {
  addHairPhoto, addPromesaGoal, adminPromesa, changePromesaGoal, deleteHairPhoto, savePromesaSettings, syncPromesaNow,
} from "@/lib/promesa.functions";
import { PROMESA_PATH } from "@/lib/promesa";

export const Route = createFileRoute("/_authenticated/admin/promesa")({ component: PromesaAdmin });

const button = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md border px-3 text-sm font-semibold hover:bg-secondary disabled:opacity-50";
const main = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:brightness-110 disabled:opacity-50";
const field = "min-h-10 w-full rounded-md border bg-background px-3 text-sm";
const box = "rounded-lg border bg-background p-4";
const when = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "Nunca";
const today = () => new Date().toISOString().slice(0, 10);

function PromesaAdmin() {
  const qc = useQueryClient();
  const { data: s, isLoading, error } = useQuery({ queryKey: ["promesa-admin"], queryFn: () => adminPromesa() });
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const act = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await work();
      const actions = (r as { actions?: string[] } | undefined)?.actions;
      setMsg(done + (actions?.length ? ": " + actions.join(" · ") : ""));
      await qc.invalidateQueries({ queryKey: ["promesa-admin"] });
      return true;
    } catch (e) {
      setMsg("Error: " + (e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  if (isLoading) return <p className="p-6">Cargando…</p>;
  if (error || !s) return <p className="p-6 text-red-600">No se pudo cargar. ¿Aplicaste el SQL de la promesa?</p>;
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">La promesa de Kelbys</h1>
          <p className="text-sm text-muted-foreground">
            Cristiano lleva <b>{s.count.toLocaleString("es-MX")}</b> de {s.goal.toLocaleString("es-MX")} · faltan {s.left}
          </p>
        </div>
        <div className="flex gap-2">
          <a href={PROMESA_PATH} target="_blank" rel="noopener" className={button}>
            <ExternalLink className="h-4 w-4" /> Ver página
          </a>
          <button className={main} disabled={busy} onClick={() => act(() => syncPromesaNow(), "Comprobado")}>
            <RefreshCw className="h-4 w-4" /> Comprobar goles ahora
          </button>
        </div>
      </header>
      {msg && <p className="rounded-md bg-secondary p-3 text-sm">{msg}</p>}
      {s.sync?.error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Último error: {s.sync.error}</p>}
      <Settings s={s} busy={busy} act={act} />
      <Photos s={s} busy={busy} act={act} />
      <Goals s={s} busy={busy} act={act} />
    </div>
  );
}

type S = NonNullable<Awaited<ReturnType<typeof adminPromesa>>>;
type Props = { s: S; busy: boolean; act: (w: () => Promise<unknown>, d: string) => Promise<boolean> };

function Settings({ s, busy, act }: Props) {
  const [f, setF] = useState({
    goal: s.goal, total: s.count, promise_date: s.promiseDate, auto_sync: s.sync?.auto ?? true,
    auto_instagram: s.sync?.instagram ?? true, final_video_url: s.finalVideo ?? "", highlight_video_url: s.highlightLinks ?? "",
    hero_image_url: s.hero.url.includes("wikimedia.org") ? "" : s.hero.url,
    hero_credit: s.hero.url.includes("wikimedia.org") ? "" : (s.hero.credit ?? ""),
  });
  const pickHero = async (file: File | undefined) => {
    if (!file) return;
    await act(async () => {
      const base64 = await readBase64(file);
      const { url } = await uploadArticleImage({ data: { fileName: file.name, base64, contentType: file.type } });
      setF((p) => ({ ...p, hero_image_url: url }));
    }, "Foto subida: escribe el crédito y pulsa Guardar");
  };
  useEffect(() => {
    setF((p) => ({ ...p, total: s.count, goal: s.goal }));
  }, [s.count, s.goal]);
  const save = (e: FormEvent) => {
    e.preventDefault();
    act(() => savePromesaSettings({
      data: {
        goal: f.goal,
        // El total oficial menos los goles registrados = goles anteriores al primero registrado.
        base_count: Math.max(0, f.total - s.goals.length),
        promise_date: f.promise_date,
        auto_sync: f.auto_sync,
        auto_instagram: f.auto_instagram,
        final_video_url: f.final_video_url.trim() || null,
        hero_image_url: f.hero_image_url.trim() || null,
        hero_credit: f.hero_credit.trim() || null,
        highlight_video_url: f.highlight_video_url.trim() || null,
      },
    }), "Guardado");
  };
  const tracked = s.goals.length;
  return (
    <form onSubmit={save} className={box + " grid gap-4"}>
      <h2 className="font-bold">Contador</h2>
      <p className="text-sm text-muted-foreground">
        Escribe el <b>total oficial de goles de Cristiano hoy</b>. Los goles de la lista de abajo ({tracked}) llegan solos
        desde ESPN; a partir de aquí el contador sube con cada gol nuevo.
      </p>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="text-sm font-semibold">Total oficial de goles hoy
          <input type="number" min={tracked} className={field} value={f.total} onChange={(e) => setF({ ...f, total: Number(e.target.value) })} />
        </label>
        <label className="text-sm font-semibold">Objetivo
          <input type="number" min={1} className={field} value={f.goal} onChange={(e) => setF({ ...f, goal: Number(e.target.value) })} />
        </label>
        <label className="text-sm font-semibold">Fecha de la promesa
          <input type="date" className={field} value={f.promise_date} onChange={(e) => setF({ ...f, promise_date: e.target.value })} />
        </label>
      </div>
      <div className="grid gap-3 md:grid-cols-[120px_1fr]">
        <img src={f.hero_image_url || s.hero.url} alt="" className="aspect-square w-full rounded object-cover" />
        <div className="grid gap-2">
          <label className="text-sm font-semibold">Foto principal de Cristiano (portada de la página)
            <input type="file" accept="image/jpeg,image/png,image/webp" className={field + " py-2"} onChange={(e) => pickHero(e.target.files?.[0])} />
          </label>
          <label className="text-sm font-semibold">Crédito de la foto (autor y licencia, obligatorio si no es tuya)
            <input className={field} maxLength={200} placeholder="Foto: Autor, licencia" value={f.hero_credit} onChange={(e) => setF({ ...f, hero_credit: e.target.value })} />
          </label>
          <p className="text-xs text-muted-foreground">Vacío = foto libre de Wikimedia Commons. Usa solo fotos propias, de agencia con licencia o libres.</p>
        </div>
      </div>
      <label className="text-sm font-semibold">Videos «Sus mejores goles» (YouTube, un enlace por línea; el crédito al canal sale solo)
        <textarea rows={3} className={field} value={f.highlight_video_url} onChange={(e) => setF({ ...f, highlight_video_url: e.target.value })} />
      </label>
      <label className="text-sm font-semibold">Video del corte de pelo (YouTube, para el final)
        <input type="url" className={field} placeholder="https://youtube.com/…" value={f.final_video_url} onChange={(e) => setF({ ...f, final_video_url: e.target.value })} />
      </label>
      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.auto_sync} onChange={(e) => setF({ ...f, auto_sync: e.target.checked })} /> Sumar goles solos (ESPN)</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.auto_instagram} onChange={(e) => setF({ ...f, auto_instagram: e.target.checked })} /> Publicar cada gol en Instagram (post + historia)</label>
      </div>
      <p className="text-xs text-muted-foreground">
        Agenda revisada: {when(s.sync?.lastSchedule ?? null)} · Goles revisados: {when(s.sync?.lastGoals ?? null)}
        {s.fixtures.length > 0 && <> · Próximo: {s.fixtures[0]!.team} vs {s.fixtures[0]!.opponent}, {when(s.fixtures[0]!.kickoff)}</>}
      </p>
      <div><button className={main} disabled={busy}>Guardar</button></div>
    </form>
  );
}

function readBase64(file: File) {
  return new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1] ?? "");
    r.onerror = () => rej(new Error("No se pudo leer la foto"));
    r.readAsDataURL(file);
  });
}

function Photos({ s, busy, act }: Props) {
  const [day, setDay] = useState(today());
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const upload = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const ok = await act(async () => {
      const base64 = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result).split(",")[1] ?? "");
        r.onerror = () => rej(new Error("No se pudo leer la foto"));
        r.readAsDataURL(file);
      });
      const { url } = await uploadArticleImage({ data: { fileName: file.name, base64, contentType: file.type } });
      await addHairPhoto({ data: { taken_on: day, image_url: url, caption: caption.trim() || null } });
    }, "Foto añadida");
    if (ok) { setFile(null); setCaption(""); }
  };
  return (
    <section className={box + " grid gap-4"}>
      <h2 className="font-bold">Fotos semanales del pelo</h2>
      <p className="text-sm text-muted-foreground">Una por semana, mismo encuadre, vertical (4:5) y sin filtros. La primera y la última forman el «antes y después».</p>
      <form onSubmit={upload} className="grid gap-3 md:grid-cols-[1fr_160px_1fr_auto] md:items-end">
        <label className="text-sm font-semibold">Foto
          <input type="file" accept="image/jpeg,image/png,image/webp" className={field + " py-2"} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <label className="text-sm font-semibold">Fecha
          <input type="date" className={field} value={day} onChange={(e) => setDay(e.target.value)} />
        </label>
        <label className="text-sm font-semibold">Nota (opcional)
          <input className={field} maxLength={200} value={caption} onChange={(e) => setCaption(e.target.value)} />
        </label>
        <button className={main} disabled={busy || !file}>Subir</button>
      </form>
      <ul className="flex gap-3 overflow-x-auto">
        {s.photos.map((p) => (
          <li key={p.id} className="w-32 shrink-0 text-xs">
            <img src={p.image_url} alt="" className="aspect-[4/5] w-full rounded object-cover" />
            <div className="mt-1 flex items-center justify-between">
              {p.taken_on}
              <button type="button" aria-label="Borrar foto" disabled={busy} onClick={() => confirm("¿Borrar esta foto?") && act(() => deleteHairPhoto({ data: p.id }), "Foto borrada")}>
                <Trash2 className="h-4 w-4 text-red-600" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Goals({ s, busy, act }: Props) {
  const [g, setG] = useState({ date: today(), minute: "", team: "Al-Nassr", opponent: "", competition: "", penalty: false });
  const add = (e: FormEvent) => {
    e.preventDefault();
    act(
      () => addPromesaGoal({
        data: {
          scored_at: new Date(g.date + "T20:00:00Z").toISOString(),
          minute: g.minute ? Number(g.minute) : null,
          team: g.team, opponent: g.opponent.trim() || null, competition: g.competition.trim() || null, penalty: g.penalty,
        },
      }),
      "Gol añadido",
    );
  };
  const rows = [...s.goals.map((x) => ({ ...x, hidden: false })), ...s.hidden.map((x) => ({ ...x, n: 0 }))]
    .sort((a, b) => b.scored_at.localeCompare(a.scored_at));
  return (
    <section className={box + " grid gap-4"}>
      <h2 className="font-bold">Goles registrados</h2>
      <p className="text-sm text-muted-foreground">Los automáticos llegan solos durante los partidos. Añade a mano solo si falta alguno; oculta los que no deban contar.</p>
      <form onSubmit={add} className="grid gap-2 md:grid-cols-6 md:items-end">
        <input type="date" className={field} value={g.date} onChange={(e) => setG({ ...g, date: e.target.value })} aria-label="Fecha" />
        <input type="number" className={field} placeholder="Minuto" value={g.minute} onChange={(e) => setG({ ...g, minute: e.target.value })} />
        <select className={field} value={g.team} onChange={(e) => setG({ ...g, team: e.target.value })} aria-label="Equipo">
          <option>Al-Nassr</option><option>Portugal</option>
        </select>
        <input className={field} placeholder="Rival" value={g.opponent} onChange={(e) => setG({ ...g, opponent: e.target.value })} />
        <input className={field} placeholder="Competición" value={g.competition} onChange={(e) => setG({ ...g, competition: e.target.value })} />
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={g.penalty} onChange={(e) => setG({ ...g, penalty: e.target.checked })} /> Penalti</label>
          <button className={main} disabled={busy}>Añadir</button>
        </div>
      </form>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr><th>Gol</th><th>Fecha</th><th>Partido</th><th>Min.</th><th>Origen</th><th /></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={"border-t " + (r.hidden ? "opacity-50" : "")}>
                <td className="py-2 font-bold">{r.hidden ? "—" : r.n}</td>
                <td>{when(r.scored_at)}</td>
                <td>{r.team} vs {r.opponent ?? "?"} <span className="text-muted-foreground">{r.competition}</span></td>
                <td>{r.minute ?? ""}{r.penalty ? " (p)" : ""}</td>
                <td>{r.source === "auto" ? "Automático" : "Manual"}</td>
                <td className="whitespace-nowrap text-right">
                  <button type="button" className="p-1" disabled={busy} aria-label={r.hidden ? "Mostrar" : "Ocultar"}
                    onClick={() => act(() => changePromesaGoal({ data: { id: r.id, action: r.hidden ? "show" : "hide" } }), r.hidden ? "Gol visible" : "Gol oculto")}>
                    {r.hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                  {r.source === "manual" && (
                    <button type="button" className="p-1" disabled={busy} aria-label="Borrar"
                      onClick={() => confirm("¿Borrar este gol?") && act(() => changePromesaGoal({ data: { id: r.id, action: "delete" } }), "Gol borrado")}>
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
