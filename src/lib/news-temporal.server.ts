// ─────────────────────────────────────────────────────────────────────────────
// Validación TEMPORAL de candidatos y textos redactados.
// Determina tipo de contenido (previa / resultado / temporada / última hora),
// busca la fecha del evento en el calendario local (football_fixtures) o en el
// propio texto, y bloquea previas caducadas, futuros sobre hechos pasados y
// arranques de temporada ya iniciados. NO consume API-Sports: sólo lee la base
// de datos propia y el texto.
// ─────────────────────────────────────────────────────────────────────────────

import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type ContentKind = "previa" | "resultado" | "temporada" | "ultima-hora" | "analisis" | "atemporal";
export type EventState = "programado" | "en-curso" | "finalizado" | "desconocido";

export interface TemporalCheck {
  kind: ContentKind;
  state: EventState;
  /** ISO del evento cuando se pudo determinar. */
  eventAt: string | null;
  /** Zona horaria usada para interpretar expresiones relativas. */
  timezone: string;
  /** Motivos de bloqueo con las claves exigidas por la política editorial. */
  reasons: string[];
  /** Señales que NO bloquean (por ejemplo un futuro legítimo). */
  warnings: string[];
  /** true si el texto puede seguir hacia publicación. */
  ok: boolean;
}

const TZ = "America/Mexico_City";

const PREVIEW_RX =
  /\b(previa|se\s+(?:jugar[aá]|medir[aá]n|enfrentar[aá]n|ver[aá]n las caras)|chocar[aá]n?|recibir[aá]n?|buscar[aá]n?|disputar[aá]n?|d[oó]nde\s+ver|a\s+qu[eé]\s+hora|horarios?\s+(?:de|del)|alineaciones probables)\b/i;
const RESULT_RX =
  /\b(resultado|marcador final|venci[oó]|gan[oó]|derrot[oó]|empat[oó]|se impuso|goleada|triunfo de|cay[oó] ante|termin[oó] el partido)\b/i;
const SEASON_START_RX =
  /\b(arranca la temporada|inicio de (?:la )?temporada|comienza la temporada|regresa con una nueva temporada|nueva temporada|arranque de (?:la )?(?:temporada|campa[ñn]a)|d[ií]a inaugural|kickoff de la temporada)\b/i;
const ANALYSIS_RX = /\b(an[aá]lisis|opini[oó]n|columna|perfil|repaso|as[ií] fue|historia de|pron[oó]stico|proyecci[oó]n|predicci[oó]n)\b/i;
const FUTURE_RX =
  /\b(hoy|ma[ñn]ana|este\s+(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)|se\s+jugar[aá]|se\s+medir[aá]n|se\s+enfrentar[aá]n|buscar[aá]n?|chocar[aá]n?|disputar[aá]n?|jugar[aá]n?|arrancar[aá]n?)\b/i;

const MONTHS: Record<string, number> = {
  enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5,
  julio: 6, agosto: 7, septiembre: 8, setiembre: 8, octubre: 9, noviembre: 10, diciembre: 11,
};

function nowInTz(now = new Date()): Date {
  return new Date(now.toLocaleString("en-US", { timeZone: TZ }));
}

export function detectContentKind(text: string): ContentKind {
  if (SEASON_START_RX.test(text)) return "temporada";
  if (RESULT_RX.test(text)) return "resultado";
  if (PREVIEW_RX.test(text)) return "previa";
  if (ANALYSIS_RX.test(text)) return "analisis";
  if (/\b(fich[oó]|lesi[oó]n|renov[oó]|despide|destituy[oó]|anunci[oó])\b/i.test(text)) return "ultima-hora";
  return "atemporal";
}

/** Fecha explícita tipo "20 de septiembre" dentro del texto. */
export function explicitDate(text: string, ref = new Date()): Date | null {
  const m = /\b(\d{1,2})\s+de\s+([a-zá-ú]+)(?:\s+de\s+(\d{4}))?/i.exec(
    text.normalize("NFC"),
  );
  if (!m) return null;
  const day = Number(m[1]);
  const month = MONTHS[(m[2] ?? "").toLowerCase()];
  if (month === undefined || !Number.isFinite(day)) return null;
  const year = m[3] ? Number(m[3]) : nowInTz(ref).getFullYear();
  const d = new Date(Date.UTC(year, month, day, 18, 0, 0)); // mediodía MX aprox.
  return Number.isFinite(d.getTime()) ? d : null;
}

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4);
}

/**
 * Busca el partido en el calendario local (sin API externa). Devuelve el
 * encuentro más cercano cuyos dos equipos aparezcan en el titular.
 */
async function fixtureFromCalendar(text: string): Promise<{ at: string; status: string } | null> {
  const words = new Set(tokens(text));
  if (words.size === 0) return null;
  const from = new Date(Date.now() - 6 * 86_400_000).toISOString();
  const to = new Date(Date.now() + 6 * 86_400_000).toISOString();
  const { data } = await supabaseAdmin
    .from("football_fixtures")
    .select("kickoff_at, status_short, home_team_name, away_team_name")
    .gte("kickoff_at", from)
    .lte("kickoff_at", to)
    .limit(400);
  for (const f of data ?? []) {
    const home = tokens(String(f.home_team_name ?? ""));
    const away = tokens(String(f.away_team_name ?? ""));
    const hitHome = home.some((w) => words.has(w));
    const hitAway = away.some((w) => words.has(w));
    if (hitHome && hitAway) {
      return { at: String(f.kickoff_at), status: String(f.status_short ?? "") };
    }
  }
  return null;
}

function stateFor(eventAt: Date | null, statusShort?: string): EventState {
  if (statusShort) {
    if (/^(FT|AET|PEN|AWD|WO)$/i.test(statusShort)) return "finalizado";
    if (/^(1H|2H|HT|ET|LIVE|BT|P)$/i.test(statusShort)) return "en-curso";
    if (/^(NS|TBD|PST)$/i.test(statusShort)) return "programado";
  }
  if (!eventAt) return "desconocido";
  const diff = Date.now() - eventAt.getTime();
  if (diff < 0) return "programado";
  if (diff < 2.5 * 3600_000) return "en-curso";
  return "finalizado";
}

/**
 * Control temporal completo de un texto (candidato o nota ya redactada).
 */
export async function checkTemporal(input: {
  title: string;
  description?: string;
  body?: string;
  sourcePublishedAt?: string | null;
}): Promise<TemporalCheck> {
  const head = `${input.title} ${input.description ?? ""}`;
  const full = `${head} ${input.body ?? ""}`;
  const kind = detectContentKind(head);
  const reasons: string[] = [];

  const fixture = await fixtureFromCalendar(head);
  const explicit = explicitDate(head) ?? explicitDate(input.body ?? "");
  const eventDate = fixture ? new Date(fixture.at) : explicit;
  const state = stateFor(eventDate, fixture?.status);

  if (kind === "previa") {
    if (state === "finalizado") reasons.push("event_already_finished", "outdated_preview");
    else if (state === "en-curso") reasons.push("outdated_preview");
    else if (state === "desconocido") reasons.push("event_date_unverified");
  }

  if (kind === "resultado" && eventDate) {
    const hours = (Date.now() - eventDate.getTime()) / 3600_000;
    if (hours > 24) reasons.push("event_already_finished");
  }

  if (kind === "temporada") {
    // Un "arranque de temporada" nunca es válido si la nota misma habla de
    // jornadas ya disputadas o si la fuente lo publica con la liga en marcha.
    if (/\b(semana|jornada|fecha)\s*([2-9]|[1-9]\d)\b/i.test(full) || state === "finalizado") {
      reasons.push("season_already_started");
    }
  }

  // El futuro después de un evento es ADVERTENCIA, no bloqueo: una cirugía
  // próxima, un partido por disputarse, una convocatoria o una recuperación
  // son futuros legítimos. Sólo bloquea la contradicción factual inequívoca:
  // anunciar como "por jugarse" el mismo evento que ya terminó.
  const warnings: string[] = [];
  if (state === "finalizado" && FUTURE_RX.test(full)) {
    warnings.push("future_tense_after_event");
  }

  const unique = [...new Set(reasons)];
  return {
    kind,
    state,
    eventAt: eventDate ? eventDate.toISOString() : null,
    timezone: TZ,
    reasons: unique,
    warnings: [...new Set(warnings)],
    ok: unique.length === 0,
  };
}
