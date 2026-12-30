// Reglas puras del Social Media Studio: programación automática de lotes de
// vídeos (sin red ni base de datos, para poder probarlas).

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DAY = 86_400_000;

/** Desfase (ms) de una zona horaria respecto a UTC en un instante dado. */
function zoneOffset(at: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(at));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return asUtc - Math.floor(at / 1000) * 1000;
}

/** Hora local de una zona ("2027-01-05", "18:30", "Europe/Madrid") → instante UTC. */
export function zonedToUtc(day: string, time: string, timeZone: string) {
  const [y, m, d] = day.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  // Dos pasadas para acertar también en los cambios de horario.
  let at = guess - zoneOffset(guess, timeZone);
  at = guess - zoneOffset(at, timeZone);
  return at;
}

/** Día local (YYYY-MM-DD) de un instante en una zona. */
export function localDay(at: number, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(at));
}

/** Hora local (HH:MM, 24 h) de un instante en una zona. */
export function localTime(at: number, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(at));
}

export function addDays(day: string, n: number) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + n * DAY).toISOString().slice(0, 10);
}

export function validTimeZone(tz: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export type Plan = {
  /** Primer día de publicación (hora local de la zona). */
  startDate: string;
  /** Vídeos por día: se usan las primeras `perDay` horas de `times`. */
  perDay: number;
  times: string[];
  timeZone: string;
};

/** Comprueba un plan y devuelve las horas ordenadas que se usarán cada día. */
export function planTimes(plan: Plan) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(plan.startDate)) throw Error("Fecha inicial no válida");
  if (!validTimeZone(plan.timeZone)) throw Error("Zona horaria no válida");
  if (!Number.isInteger(plan.perDay) || plan.perDay < 1 || plan.perDay > 24)
    throw Error("Elige entre 1 y 24 vídeos por día");
  const times = [...new Set(plan.times)].filter((t) => HHMM.test(t)).sort();
  if (times.length < plan.perDay)
    throw Error(
      `Indica ${plan.perDay} horario${plan.perDay > 1 ? "s" : ""} distinto${plan.perDay > 1 ? "s" : ""}`,
    );
  return times.slice(0, plan.perDay);
}

/**
 * Genera `count` huecos de publicación consecutivos según el plan, todos
 * posteriores a `after` (y a `now`): 30 vídeos a 1 por día → 30 días seguidos.
 */
export function slots(plan: Plan, count: number, opts: { after?: number; now?: number } = {}) {
  const times = planTimes(plan);
  const floor = Math.max(opts.after ?? -Infinity, opts.now ?? -Infinity);
  const out: number[] = [];
  for (
    let day = plan.startDate, guard = 0;
    out.length < count && guard < 3660;
    day = addDays(day, 1), guard++
  ) {
    for (const t of times) {
      const at = zonedToUtc(day, t, plan.timeZone);
      if (at > floor) out.push(at);
      if (out.length === count) break;
    }
  }
  if (out.length < count) throw Error("La programación supera los 10 años");
  return out;
}

export type Scheduled = { id: string; at: number };

/**
 * Inserta `count` vídeos nuevos a partir de `from` y empuja hacia atrás, hueco
 * a hueco, los ya programados del lote que ocupaban esas fechas
 * (reprogramación automática). Devuelve las fechas nuevas y los cambios.
 */
export function insertInto(
  plan: Plan,
  existing: Scheduled[],
  count: number,
  from: number,
  now: number,
) {
  const queue = [...existing].sort((a, b) => a.at - b.at);
  const before = queue.filter((s) => s.at < from);
  const after = queue.filter((s) => s.at >= from);
  const fresh = slots(
    { ...plan, startDate: localDay(Math.max(from, now), plan.timeZone) },
    count + after.length,
    {
      after: Math.max(from, now) - 1,
      now,
    },
  );
  const moved = after
    .map((s, i) => ({ id: s.id, at: fresh[count + i] }))
    .filter((m, i) => m.at !== after[i].at);
  return { newSlots: fresh.slice(0, count), moved, untouched: before.length };
}

/** Reparte de nuevo las fechas de un lote siguiendo un orden nuevo (mismas fechas, otro orden). */
export function reorder(existing: Scheduled[], order: string[]) {
  const dates = existing.map((s) => s.at).sort((a, b) => a - b);
  const known = new Set(existing.map((s) => s.id));
  const ids = order.filter((id) => known.has(id));
  if (ids.length !== existing.length || new Set(ids).size !== ids.length)
    throw Error("El nuevo orden debe incluir cada vídeo una vez");
  return ids.map((id, i) => ({ id, at: dates[i] }));
}

/** Título legible a partir del nombre del archivo ("mourinho_valdebebas-2.mp4" → "Mourinho valdebebas 2"). */
export function titleFromFile(name: string) {
  const base = name
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/^(VID|IMG|PXL|MOV)[_-]?\d{8}[_-]?\d*/i, "");
  const t = base
    .replace(/[_\-.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
}

/** Une texto y hashtags sin repetir etiquetas ya presentes. */
export function withHashtags(text: string, tags: string[]) {
  const have = new Set((text.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((t) => t.toLowerCase()));
  const add = tags
    .map((t) => "#" + t.replace(/^#/, "").replace(/[^\p{L}\p{N}_]/gu, ""))
    .filter((t) => t.length > 1 && !have.has(t.toLowerCase()) && have.add(t.toLowerCase()));
  return add.length ? `${text.trim()}\n\n${add.join(" ")}`.trim() : text;
}
