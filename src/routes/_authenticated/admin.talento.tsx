import { csvCell } from "@/lib/talent";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { listTalent, updateTalent, saveTalentSettings } from "@/lib/talent.functions";
export const Route = createFileRoute("/_authenticated/admin/talento")({ component: TalentAdmin });
type Candidate = {
  id: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  university: string;
  career: string;
  academic: string;
  area: string;
  sports: string;
  availability: string;
  modality: string;
  portfolio: string;
  motivation: string;
  origin: string;
  status: string;
  notes: string;
  created_at: string;
};
type Settings = {
  enabled: boolean;
  headline: string;
  placements: ("portada" | "articulo" | "quienes-somos" | "corresponsales" | "footer")[];
  closes_on: string | null;
};
const statuses = [
  "nueva",
  "revision",
  "entrevista",
  "seleccionado",
  "no_seleccionado",
  "incorporado",
] as const;
const labels = [
  "Nueva",
  "En revisión",
  "Entrevista",
  "Seleccionado",
  "No seleccionado",
  "Incorporado",
];
const places = ["portada", "articulo", "quienes-somos", "corresponsales", "footer"] as const;
export function TalentAdmin() {
  const [rows, setRows] = useState<Candidate[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    try {
      const result = await listTalent();
      setRows(result.rows);
      setSettings(result.settings);
    } catch {
      setMessage("No se pudo cargar el programa. Comprueba la configuración.");
    }
  }
  useEffect(() => {
    void load();
  }, []);
  const shown = rows.filter(
    (r) =>
      (!status || r.status === status) &&
      [r.name, r.email, r.country, r.city, r.university, r.career, r.area]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  async function save() {
    if (!settings || busy) return;
    setBusy(true);
    try {
      await saveTalentSettings({ data: settings });
      setMessage("Configuración guardada.");
    } catch {
      setMessage("No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }
  async function csv() {
    try {
      const fresh = await listTalent();
      const ids = new Set(shown.map((r) => r.id));
      const keys = [
        "name",
        "email",
        "phone",
        "country",
        "city",
        "university",
        "career",
        "area",
        "status",
        "origin",
        "created_at",
      ] as const;
      const cell = csvCell;
      const blob = new Blob(
        [
          "\uFEFF" +
            [
              keys.join(","),
              ...fresh.rows
                .filter((r) => ids.has(r.id))
                .map((r) => keys.map((k) => cell(r[k] || "")).join(",")),
            ].join("\r\n"),
        ],
        { type: "text/csv;charset=utf-8" },
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "talento.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setMessage("No se pudo autorizar la exportación.");
    }
  }
  const cls = "min-w-0 max-w-full rounded border bg-background p-2";
  return (
    <section className="space-y-5 [overflow-wrap:anywhere]">
      <h1 className="font-display text-4xl">Gestión de talento</h1>
      <p role="status">{message}</p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statuses.slice(0, 4).map((s, i) => (
          <div key={s} className="rounded border bg-card p-4">
            <p>{labels[i]}</p>
            <strong className="text-3xl">{rows.filter((r) => r.status === s).length}</strong>
          </div>
        ))}
      </div>
      {settings && (
        <details className="rounded border bg-card p-4">
          <summary className="cursor-pointer font-bold">Configurar convocatoria</summary>
          <div className="mt-4 grid gap-3">
            <label>
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })}
              />{" "}
              Convocatoria activa
            </label>
            <label>
              Título{" "}
              <input
                className={cls + " w-full"}
                value={settings.headline}
                maxLength={180}
                onChange={(e) => setSettings({ ...settings, headline: e.target.value })}
              />
            </label>
            <label>
              Fecha de cierre (UTC, inclusive){" "}
              <input
                className={cls}
                type="date"
                value={settings.closes_on || ""}
                onChange={(e) => setSettings({ ...settings, closes_on: e.target.value || null })}
              />
            </label>
            {places.map((p) => (
              <label key={p}>
                <input
                  type="checkbox"
                  checked={settings.placements.includes(p)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      placements: e.target.checked
                        ? [...settings.placements, p]
                        : settings.placements.filter((x) => x !== p),
                    })
                  }
                />{" "}
                {p}
              </label>
            ))}
            <button
              disabled={busy}
              onClick={save}
              className="rounded bg-primary p-2 text-primary-foreground"
            >
              Guardar configuración
            </button>
          </div>
        </details>
      )}
      <div className="flex flex-wrap gap-2">
        <input
          className={cls}
          aria-label="Buscar candidatos"
          placeholder="Nombre, país, universidad…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className={cls}
          aria-label="Estado"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">Todos los estados</option>
          {statuses.map((s, i) => (
            <option key={s} value={s}>
              {labels[i]}
            </option>
          ))}
        </select>
        <button className={cls} onClick={csv}>
          Exportar CSV
        </button>
        <button className={cls} onClick={load}>
          Actualizar
        </button>
      </div>
      <p>{shown.length} solicitudes (hasta 500 recientes)</p>
      {shown.map((r) => (
        <details key={r.id} className="rounded border bg-card p-4">
          <summary className="cursor-pointer font-bold">
            {r.name} · {r.city}, {r.country} · {r.area} ·{" "}
            {labels[statuses.indexOf(r.status as (typeof statuses)[number])]}
          </summary>
          <div className="mt-3 space-y-2 break-words">
            <p>
              {r.email} · {r.phone}
            </p>
            <p>
              {r.university} · {r.career} · {r.academic}
            </p>
            <p>
              {r.sports} · {r.availability} · {r.modality}
            </p>
            <p>Portafolio: {r.portfolio}</p>
            <p>{r.motivation}</p>
            <p>Origen: {r.origin}</p>
            <form
              className="grid gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                try {
                  await updateTalent({
                    data: {
                      id: r.id,
                      status: String(f.get("status")) as (typeof statuses)[number],
                      notes: String(f.get("notes")),
                    },
                  });
                  setMessage("Solicitud actualizada.");
                  await load();
                } catch {
                  setMessage("No se pudo actualizar.");
                }
              }}
            >
              <select name="status" defaultValue={r.status} className={cls}>
                {statuses.map((s, i) => (
                  <option key={s} value={s}>
                    {labels[i]}
                  </option>
                ))}
              </select>
              <textarea
                name="notes"
                aria-label="Notas internas"
                defaultValue={r.notes}
                maxLength={4000}
                className={cls}
              />
              <button className={cls}>Guardar evaluación</button>
              {r.status === "seleccionado" && (
                <a className="underline" href="/admin/corresponsales">
                  Preparar invitación en Corresponsales
                </a>
              )}
            </form>
          </div>
        </details>
      ))}
    </section>
  );
}
