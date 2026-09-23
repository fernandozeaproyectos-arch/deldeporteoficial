// ─────────────────────────────────────────────────────────────────────────────
// SALUD DE FUENTES. Registro en memoria del resultado de cada consulta de
// captación: cuándo se consultó, qué devolvió, cuántas noticias eran
// utilizables, con qué método se extrajo el cuerpo y cuál fue el último error.
// No consume IA ni la API deportiva; se vuelca en la bitácora de cada ciclo.
// ─────────────────────────────────────────────────────────────────────────────

export interface SourceHealth {
  id: string;
  name: string;
  /** "rss" | "índice" | "buscador" */
  mechanism: string;
  lastCheckedAt?: string;
  /** "ok" | "sin cambios" | "vacío" | "error" */
  result: string;
  found: number;
  usable: number;
  /** Método de extracción que funcionó más veces en este dominio. */
  method?: string;
  /** Fecha más reciente vista en la fuente. */
  latestAt?: string;
  lastError?: string;
  nextCheckAt?: string;
  /** Fallos consecutivos (para la alerta de fuente prioritaria caída). */
  failures: number;
  priority: boolean;
}

const health = new Map<string, SourceHealth>();

export function resetSourceHealth() {
  health.clear();
}

export function recordSourceCheck(entry: {
  id: string;
  name: string;
  mechanism: string;
  result: string;
  found?: number;
  usable?: number;
  method?: string;
  latestAt?: string;
  error?: string;
  nextCheckAt?: string;
  priority?: boolean;
  now?: number;
}) {
  const prev = health.get(entry.id);
  const failed = entry.result === "error";
  health.set(entry.id, {
    id: entry.id,
    name: entry.name,
    mechanism: entry.mechanism,
    lastCheckedAt: new Date(entry.now ?? Date.now()).toISOString(),
    result: entry.result,
    found: entry.found ?? 0,
    usable: entry.usable ?? prev?.usable ?? 0,
    method: entry.method ?? prev?.method,
    latestAt: entry.latestAt ?? prev?.latestAt,
    lastError: failed ? (entry.error ?? "sin detalle") : prev?.lastError,
    nextCheckAt: entry.nextCheckAt ?? prev?.nextCheckAt,
    failures: failed ? (prev?.failures ?? 0) + 1 : 0,
    priority: entry.priority ?? prev?.priority ?? false,
  });
}

/** Suma noticias utilizables a una fuente ya registrada en este ciclo. */
export function recordUsable(id: string, method?: string) {
  const row = health.get(id);
  if (!row) return;
  row.usable += 1;
  if (method) row.method = method;
}

export function sourceHealthSnapshot(): SourceHealth[] {
  return [...health.values()].sort((a, b) => Number(b.priority) - Number(a.priority) || b.usable - a.usable);
}

/** Alertas visibles en el panel a partir del estado actual de las fuentes. */
export function sourceHealthAlerts(rows: SourceHealth[]): string[] {
  const alerts: string[] = [];
  if (rows.length > 0 && rows.every((r) => r.usable === 0)) {
    alerts.push("Ninguna fuente entregó material utilizable en este ciclo");
  }
  for (const r of rows) {
    if (r.priority && r.failures >= 3) {
      alerts.push(`${r.name} falló ${r.failures} veces seguidas`);
    }
  }
  return alerts;
}
