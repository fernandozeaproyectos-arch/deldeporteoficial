import { LOGO_DARK_PNG_B64, LOGO_DARK_RATIO } from "./ig-logo-dark";
// Piezas de Analytics para Instagram (post 4:5 e historia 9:16), sin IA:
// «Duelo» los días de partido y «Ficha del equipo» los demás días. Todo sale de
// datos reales de la sección Analytics; si falta un dato, la pieza no se publica.
import { plain, POPULARITY } from "./ig-selection";

export const INK = "#04140b";
export const INK2 = "#0d3320";
export const GREEN = "#2f9e5b";
export const GOLD = "#e0ad3c";
const F = "DejaVu Sans, Liberation Sans, Arial, sans-serif";
export const POST = { w: 1080, h: 1350 } as const;
export const STORY = { w: 1080, h: 1920 } as const;
/** Muestra mínima: con menos partidos no hay comparativa fiable. */
export const MIN_SAMPLE = 5;

export type CardSide = {
  name: string;
  short: string;
  crest?: string | null;
  power: number;
  rank: number;
  gf: number;
  ga: number;
  win: number;
  over: number;
  form: string[];
  /** Jugador estrella del club, foto libre (Wikimedia Commons). */
  star?: { name: string; photo: string | null } | null;
};
export type DuelPayload = {
  kind: "duelo";
  league: { id: number; name: string; logo?: string | null };
  kickoff: string | null;
  a: CardSide;
  b: CardSide;
  h2h: string | null;
  sample: number;
  photo: string | null;
  /** Estadio del local, a sangre de fondo. */
  stadium?: string | null;
  /** Autores y licencias de las fotos libres. */
  credits?: string;
};
export type TeamPayload = {
  kind: "ficha";
  league: { id: number; name: string; logo?: string | null };
  team: CardSide;
  big: string;
  bigLabel: string;
  facts: [string, string][];
  note: string;
  photo: string | null;
  stadium?: string | null;
  credits?: string;
};
/** Fila de una pieza de lista (posiciones, goleadores, resultados). */
export type ListRow = {
  rank?: number;
  crest?: string | null;
  name: string;
  /** Resultados: escudo y nombre del visitante. */
  crest2?: string | null;
  name2?: string;
  v1: string;
  v2?: string;
  /** Resalta la fila (líder, el que más cambia…). */
  hl?: boolean;
};
export type ListPayload = {
  kind: "lista";
  mode: "titulo" | "descenso" | "goleadores" | "resultados";
  league: { id: number; name: string; logo?: string | null };
  title: string;
  subtitle: string;
  cols: [string, string?];
  rows: ListRow[];
  /** Protagonista a sangre (líder, pichichi…), foto libre. */
  star?: { name: string; photo: string | null } | null;
  photo: string | null;
  stadium?: string | null;
  credits?: string;
  note: string;
  /** Escudo grande de arriba cuando no hay foto de jugador: el del club cuyo estadio va de fondo. */
  heroCrest?: string | null;
};
export type CardPayload = DuelPayload | TeamPayload | ListPayload;

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const em = (t: string) =>
  [...t].reduce((a, c) => a + (c === " " ? 0.35 : /[A-ZÁÉÍÓÚÑÜ0-9%]/.test(c) ? 0.76 : 0.64), 0);
/** Tamaño que hace caber el texto en `w` px sin pasar de `max`. */
export const fitSize = (t: string, w: number, max: number) =>
  Math.max(18, Math.min(max, Math.floor(w / Math.max(em(t), 1))));
const txt = (x: number, y: number, s: string, size: number, fill: string, extra = "") =>
  `<text x="${x}" y="${y}" font-family="${F}" font-size="${size}" font-weight="bold" fill="${fill}" ${extra}>${esc(s)}</text>`;

/** Popularidad de un nombre con la misma lista que prioriza las noticias. */
export function popularity(name: string) {
  const p = plain(name);
  return POPULARITY.reduce((s, g) => s + (g.names.some((rx) => rx.test(p)) ? g.points : 0), 0);
}

/** Peso de la competición: Champions arriba del todo. */
export const LEAGUE_WEIGHT: Record<number, number> = {
  2: 10,
  3: 5,
  140: 5,
  39: 5,
  262: 5,
  135: 3,
  78: 3,
  61: 3,
  13: 4,
  253: 2,
};

/**
 * Liga activa: jugó en los últimos 10 días o vuelve a jugar en los próximos 5.
 * Una liga de vacaciones (p. ej. Liga MX entre torneos) no genera piezas.
 */
export function leagueActive(
  lastPlayed: string | null,
  nextKickoff: string | null,
  now = Date.now(),
) {
  const day = 86_400_000;
  const recent = !!lastPlayed && now - Date.parse(lastPlayed) <= 10 * day;
  const soon =
    !!nextKickoff &&
    Date.parse(nextKickoff) - now <= 5 * day &&
    Date.parse(nextKickoff) >= now - 3 * 3600_000;
  return recent || soon;
}

/** Nombre corto para el escudo de reserva y los textos. */
export function shortName(name: string) {
  const words = name
    .replace(/\b(fc|cf|club|de|del|sad|rcd|ud|cd|sc|ac|as)\b/gi, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return (words.length > 1 ? words.map((w) => w[0]).join("") : (words[0] ?? name).slice(0, 3))
    .toUpperCase()
    .slice(0, 4);
}

/** Empareja nombres de la tabla de partidos con los de Analytics («Barcelona» ↔ «FC Barcelona»). */
export function matchTeam<T extends { name: string }>(name: string, teams: T[]): T | null {
  const tokens = (s: string) =>
    new Set(
      plain(s)
        .replace(/[^a-z0-9 ]/g, " ")
        .split(/\s+/)
        .filter(
          (w) => w.length > 1 && !["fc", "cf", "club", "de", "del", "sad", "the"].includes(w),
        ),
    );
  const want = tokens(name);
  let best: T | null = null;
  let bestScore = 0;
  for (const t of teams) {
    const have = tokens(t.name);
    const small = want.size <= have.size ? want : have;
    const big = small === want ? have : want;
    if (!small.size || ![...small].every((w) => big.has(w))) continue;
    const score = small.size / big.size;
    if (score > bestScore) ((best = t), (bestScore = score));
  }
  return best;
}

/** Logotipo de la competición (mismo CDN que el calendario de la web; ids de API-Sports). */
/** Versión para fondo oscuro (ESPN) de las ligas prioritarias; el resto, el logotipo de API-Sports. */
const DARK_LEAGUE_LOGO: Record<number, number> = { 39: 23, 140: 15, 135: 12, 78: 10, 61: 9, 2: 2 };
export const leagueLogoUrl = (id: number) =>
  DARK_LEAGUE_LOGO[id]
    ? `https://a.espncdn.com/i/leaguelogos/soccer/500-dark/${DARK_LEAGUE_LOGO[id]}.png`
    : `https://media.api-sports.io/football/leagues/${id}.png`;

/** Husos que se muestran siempre: España, Los Ángeles, Ciudad de México, Nueva York y Buenos Aires. */
export const ZONES = [
  { label: "ESP", city: "España", tz: "Europe/Madrid" },
  { label: "L.A.", city: "Los Ángeles", tz: "America/Los_Angeles" },
  { label: "CDMX", city: "Ciudad de México", tz: "America/Mexico_City" },
  { label: "NY", city: "Nueva York", tz: "America/New_York" },
  { label: "BS AS", city: "Buenos Aires", tz: "America/Argentina/Buenos_Aires" },
] as const;

/** Día (según España) y hora en cada huso; marca (+1)/(-1) si allí cae otro día. */
export function kickoffTimes(iso: string | null, now = Date.now()) {
  if (!iso) return null;
  const d = new Date(iso);
  const ymd = (tz: string, at: Date) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(at);
  const hm = (tz: string) => {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(d);
    const get = (t: string) => parts.find((x) => x.type === t)?.value ?? "00";
    return `${get("hour")}:${get("minute")}`;
  };
  const base = ymd("Europe/Madrid", d);
  const [, mm, dd] = base.split("-");
  const day = base === ymd("Europe/Madrid", new Date(now)) ? "HOY" : `${dd}/${mm}`;
  const times = ZONES.map((z) => {
    const other = ymd(z.tz, d);
    const shift = other === base ? "" : other < base ? " (-1)" : " (+1)";
    return { ...z, time: hm(z.tz) + shift };
  });
  return { day, times };
}

/** «HOY · ESP 21:00 · L.A. 12:00 · CDMX 14:00 · NY 15:00 · BS AS 17:00» */
export function kickoffLabel(iso: string | null, now = Date.now()) {
  const k = kickoffTimes(iso, now);
  return k ? [k.day, ...k.times.map((t) => `${t.label} ${t.time}`)].join(" · ") : "";
}

// ── Plantillas ───────────────────────────────────────────────────────────────
const PAD = 48;
/** Margen mínimo del logotipo DelDeporte: lo más esquinado posible sin tocar el borde. */
const CORNER = 22;

/** Escudo protagonista sin placa: halo claro detrás y sombra para que se lea sobre el degradado. */
function crest(cx: number, cy: number, r: number, s: CardSide) {
  const glow = `<circle cx="${cx}" cy="${cy}" r="${r * 1.35}" fill="url(#halo)"/>`;
  if (s.crest)
    return `${glow}<image href="${s.crest}" xlink:href="${s.crest}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid meet" filter="url(#sh)"/>`;
  return `${glow}<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${GOLD}" stroke-width="6"/>${txt(cx, cy + r * 0.22, s.short, Math.round(r * (s.short.length > 3 ? 0.5 : 0.6)), "#ffffff", 'text-anchor="middle"')}`;
}

/** Logotipo de la competición sobre placa blanca (se lee sobre cualquier foto). */
function leagueBadge(x: number, y: number, size: number, logo?: string | null) {
  if (!logo) return `<rect x="${x}" y="${y}" width="10" height="${size}" fill="${GOLD}"/>`;
  return `<circle cx="${x + size / 2}" cy="${y + size / 2}" r="${size * 0.75}" fill="url(#halo)"/><image href="${logo}" xlink:href="${logo}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet" filter="url(#sh)"/>`;
}

/** Fila con la hora en los cinco husos. */
function timeRow(x: number, y: number, width: number, iso: string | null, big = 30) {
  const k = kickoffTimes(iso);
  if (!k) return "";
  const col = width / k.times.length;
  return k.times
    .map((t, i) => {
      const cx = x + col * i + col / 2;
      return `<rect x="${x + col * i + 4}" y="${y - big - 26}" width="${col - 8}" height="${big + 46}" rx="10" fill="${INK}" fill-opacity="0.55" stroke="#ffffff" stroke-opacity="0.15"/>${txt(cx, y - big + 2, t.label, Math.round(big * 0.62), GOLD, 'text-anchor="middle" letter-spacing="2"')}${txt(cx, y + 10, t.time, fitSize(t.time, col - 20, big), "#ffffff", 'text-anchor="middle"')}`;
    })
    .join("");
}

const DOT: Record<string, string> = { G: GREEN, E: GOLD, P: "#7b8a82" };
function form(x: number, y: number, f: string[], anchor: "start" | "end", s = 1) {
  const list = f.slice(-5);
  const step = 44 * s;
  return list
    .map((r, i) => {
      const cx = anchor === "start" ? x + i * step : x - (list.length - 1 - i) * step;
      return `<circle cx="${cx}" cy="${y}" r="${17 * s}" fill="${DOT[r] ?? "#555"}"/>${txt(cx, y + 7 * s, r, Math.round(20 * s), r === "E" ? INK : "#ffffff", 'text-anchor="middle"')}`;
    })
    .join("");
}

const n1 = (n: number) => n.toFixed(1).replace(".", ",");
const pct = (n: number) => `${Math.round(n)}%`;

const open = (w: number, h: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;

/**
 * Fondo inmersivo: el estadio a sangre (o la foto de la noticia) bajo un velo verde oscuro
 * que se cierra hacia abajo, donde van los datos.
 */
/**
 * Estadio nocturno ilustrado (arte propio, sin licencias) para cuando no hay foto libre:
 * gradas en silueta, cuatro torres de focos con haces de luz y el césped en perspectiva.
 */
function stadiumArt(w: number, h: number) {
  const hz = h * 0.4; // línea de las gradas
  const out = [
    `<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#020a06"/><stop offset="1" stop-color="#0b2a1a"/></linearGradient>
  <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f7a45"/><stop offset="1" stop-color="#0c3b22"/></linearGradient>
  <radialGradient id="lamp"><stop offset="0" stop-color="#fffbe6" stop-opacity="1"/><stop offset="0.25" stop-color="#fff1b8" stop-opacity="0.55"/><stop offset="1" stop-color="#fff1b8" stop-opacity="0"/></radialGradient>
  <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6cc" stop-opacity="0.22"/><stop offset="1" stop-color="#fff6cc" stop-opacity="0"/></linearGradient>
</defs>`,
    `<rect width="${w}" height="${h}" fill="url(#sky)"/>`,
    `<rect width="${w}" height="${h}" fill="url(#glow)"/>`,
  ];
  // Césped en perspectiva con franjas de corte.
  const gy = hz + h * 0.05;
  out.push(`<polygon points="${-w * 0.2},${h} ${w * 1.2},${h} ${w * 0.86},${gy} ${w * 0.14},${gy}" fill="url(#grass)"/>`);
  for (let i = 0; i < 8; i += 2) {
    const t0 = i / 8;
    const t1 = (i + 1) / 8;
    const xa = (t: number, bottom: boolean) => (bottom ? -w * 0.2 + t * w * 1.4 : w * 0.14 + t * w * 0.72);
    out.push(`<polygon points="${xa(t0, true)},${h} ${xa(t1, true)},${h} ${xa(t1, false)},${gy} ${xa(t0, false)},${gy}" fill="#ffffff" fill-opacity="0.045"/>`);
  }
  // Líneas del campo: banda, medio campo y círculo central en perspectiva.
  const line = 'fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="4"';
  const my = gy + (h - gy) * 0.42;
  out.push(
    `<polygon points="${w * 0.02},${h} ${w * 0.98},${h} ${w * 0.8},${gy + 10} ${w * 0.2},${gy + 10}" ${line}/>`,
    `<line x1="${w * 0.08}" y1="${my}" x2="${w * 0.92}" y2="${my}" ${line}/>`,
    `<ellipse cx="${w / 2}" cy="${my}" rx="${w * 0.17}" ry="${(h - gy) * 0.09}" ${line}/>`,
  );
  // Gradas: dos anillos en silueta con filas de luces tenues.
  out.push(
    `<path d="M0 ${hz - h * 0.1} Q ${w / 2} ${hz - h * 0.2} ${w} ${hz - h * 0.1} L ${w} ${gy} L 0 ${gy} Z" fill="#06160d"/>`,
    `<path d="M0 ${hz - h * 0.02} Q ${w / 2} ${hz - h * 0.09} ${w} ${hz - h * 0.02} L ${w} ${gy} L 0 ${gy} Z" fill="#0a2015"/>`,
  );
  for (let r = 0; r < 3; r++) {
    const y = hz - h * (0.075 - r * 0.02);
    out.push(`<path d="M0 ${y} Q ${w / 2} ${y - h * 0.07} ${w} ${y}" fill="none" stroke="#ffffff" stroke-opacity="0.07" stroke-width="3" stroke-dasharray="3 9"/>`);
  }
  // Torres de focos con halo y haz hacia el césped.
  const towers = [w * 0.06, w * 0.3, w * 0.7, w * 0.94];
  towers.forEach((x, i) => {
    const top = hz - h * (i === 0 || i === 3 ? 0.27 : 0.3);
    out.push(
      `<polygon points="${x - 26},${top} ${x + 26},${top} ${w / 2 + (x - w / 2) * 0.35 + 160},${h} ${w / 2 + (x - w / 2) * 0.35 - 160},${h}" fill="url(#beam)"/>`,
      `<line x1="${x}" y1="${top}" x2="${x}" y2="${hz - h * 0.08}" stroke="#041009" stroke-width="8"/>`,
      `<rect x="${x - 30}" y="${top - 14}" width="60" height="26" rx="4" fill="#fffbe6"/>`,
      `<circle cx="${x}" cy="${top}" r="${w * 0.14}" fill="url(#lamp)"/>`,
    );
  });
  return out.join("\n");
}

function stage(w: number, h: number, pic: string | null, fadeFrom = 0.5, behindPlayers = false) {
  // Con jugadores encima, el estadio va desenfocado y más oscuro: da ambiente sin competir con ellos.
  const bg = pic
    ? `<filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="${behindPlayers ? 7 : 1.2}"/></filter>
<image href="${pic}" xlink:href="${pic}" x="${-w * 0.1}" y="${-h * 0.12}" width="${w * 1.2}" height="${h * 1.2}" preserveAspectRatio="xMidYMax slice" filter="url(#soft)"/>
<rect width="${w}" height="${h}" fill="${INK}" fill-opacity="${behindPlayers ? 0.62 : 0.45}"/>`
    : stadiumArt(w, h);
  return `<defs>
  <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${INK}" stop-opacity="0.55"/>
    <stop offset="0.18" stop-color="${INK}" stop-opacity="0"/>
    <stop offset="${fadeFrom}" stop-color="${INK}" stop-opacity="0.15"/>
    <stop offset="${Math.min(0.95, fadeFrom + 0.2)}" stop-color="${INK}" stop-opacity="0.95"/>
    <stop offset="1" stop-color="${INK}" stop-opacity="1"/>
  </linearGradient>
  <radialGradient id="glow" cx="0.5" cy="0.32" r="0.75">
    <stop offset="0" stop-color="${GREEN}" stop-opacity="0.45"/>
    <stop offset="1" stop-color="${GREEN}" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="halo">
    <stop offset="0" stop-color="#ffffff" stop-opacity="0.34"/>
    <stop offset="0.6" stop-color="#ffffff" stop-opacity="0.12"/>
    <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="toL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.35" stop-color="#fff" stop-opacity="1"/></linearGradient>
  <linearGradient id="toR" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.35" stop-color="#fff" stop-opacity="1"/></linearGradient>
  <linearGradient id="toB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.12" stop-color="#fff" stop-opacity="1"/><stop offset="0.62" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="cutL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.16" stop-color="#fff" stop-opacity="1"/></linearGradient>
  <linearGradient id="cutR" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.16" stop-color="#fff" stop-opacity="1"/></linearGradient>
  <linearGradient id="down" x1="0" y1="0" x2="0" y2="1"><stop offset="0.6" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#000" flood-opacity="0.55"/></filter>
</defs>
<rect width="${w}" height="${h}" fill="${INK}"/>
${bg}
<rect width="${w}" height="${h}" fill="url(#floor)"/>`;
}

/** Marca arriba: se dibuja al final para que ninguna foto la tape. */
function brand(_w: number, headerY: number, logo: string) {
  return logoOnly(CORNER, headerY, logo, 56);
}

let maskSeq = 0;
/** Foto del jugador a sangre en una caja, fundida hacia un lado y hacia abajo. */
function starPhoto(x: number, y: number, w: number, h: number, photo: string, fade: "left" | "right") {
  const id = `m${++maskSeq}`;
  return `<mask id="${id}a" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${fade === "left" ? "toL" : "toR"})"/></mask>
<mask id="${id}b" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#toB)"/></mask>
<g mask="url(#${id}b)"><g mask="url(#${id}a)"><image href="${photo}" xlink:href="${photo}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMin slice"/></g></g>`;
}

/** Pie con autores y licencias de las fotos (obligatorio en las licencias libres). */
function credits(w: number, y: number, c?: string) {
  if (!c) return "";
  const t = c.length > 160 ? c.slice(0, 157) + "…" : c;
  return `<text x="${PAD}" y="${y}" font-family="${F}" font-size="${Math.max(12, Math.min(16, Math.floor((w - 2 * PAD) / (t.length * 0.55))))}" fill="#ffffff" opacity="0.6">${esc(t)}</text>`;
}


// ── Piezas con la foto de protagonista y poco texto ─────────────────────────
/** Foto a sangre que se funde hacia abajo con el fondo (sin corte visible). */
function heroPhoto(x: number, y: number, w: number, h: number, photo: string, fade?: "left" | "right") {
  const id = `h${++maskSeq}`;
  const side = fade
    ? `<mask id="${id}a" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${fade === "left" ? "cutL" : "cutR"})"/></mask>`
    : "";
  const img = `<image href="${photo}" xlink:href="${photo}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMin slice"/>`;
  return `<mask id="${id}b" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#down)"/></mask>
${side}<g mask="url(#${id}b)">${fade ? `<g mask="url(#${id}a)">${img}</g>` : img}</g>`;
}

/** Retícula fina dorada en la zona de datos: textura de marca, no compite con el texto. */
function grid(w: number, y0: number, y1: number) {
  const lines: string[] = [];
  for (let x = PAD; x <= w - PAD; x += 82) lines.push(`M${x} ${y0}V${y1}`);
  for (let y = y0 + 40; y <= y1; y += 82) lines.push(`M0 ${y}H${w}`);
  return `<path d="${lines.join("")}" stroke="${GOLD}" stroke-opacity="0.09" stroke-width="1.5" fill="none"/>`;
}

/** Nombre sobre una placa verde DelDeporte (como una etiqueta de transmisión). */
function namePlate(cx: number, y: number, name: string, size: number, maxW: number) {
  const N = name.toUpperCase();
  const fs = fitSize(N, maxW - 60, size);
  const tw = Math.min(maxW, N.length * fs * 0.66 + 64);
  return `<rect x="${cx - tw / 2}" y="${y}" width="${tw}" height="${fs * 1.5}" rx="6" fill="${GREEN}"/>
<rect x="${cx - tw / 2}" y="${y + fs * 1.5 - 6}" width="${tw}" height="6" fill="${GOLD}"/>
${txt(cx, y + fs * 1.08, N, fs, "#ffffff", 'text-anchor="middle" letter-spacing="1"')}`;
}

/** Cifra grande y su etiqueta, centradas. */
function stat(cx: number, y: number, v: string, label: string, size: number, maxW: number) {
  const L = label.toUpperCase();
  // Etiquetas largas en dos líneas (corte en «:» o en el espacio más cercano al centro); el
  // espaciado entre letras se descuenta del ancho para que nunca invada la cifra de al lado.
  let lines = [L];
  if (L.length > 22) {
    const colon = L.indexOf(": ");
    let cut = colon > 0 ? colon : -1;
    if (cut < 0) {
      const mid = L.length / 2;
      for (let i = 0; i < L.length; i++) if (L[i] === " " && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i;
    }
    if (cut > 0) lines = [L.slice(0, cut).trim(), L.slice(cut + 1).trim()];
  }
  const ls = Math.max(...lines.map((l) => l.length));
  const fs = Math.min(fitSize(lines.reduce((a, b) => (a.length >= b.length ? a : b)), maxW - ls * 2, Math.round(size * 0.24)), Math.round(size * 0.24));
  return `${txt(cx, y, v, fitSize(v, maxW, size), "#ffffff", 'text-anchor="middle" filter="url(#sh)"')}
${lines.map((l, i) => txt(cx, y + size * 0.42 + i * fs * 1.25, l, fs, GOLD, 'text-anchor="middle" letter-spacing="2"')).join("\n")}`;
}

/** Logotipo DelDeporte para fondo oscuro, sin placa (el `logo` recibido queda por compatibilidad). */
function logoOnly(x: number, y: number, _logo?: string, height = 72) {
  const href = `data:image/png;base64,${LOGO_DARK_PNG_B64}`;
  const w = Math.round(height * LOGO_DARK_RATIO);
  return `<image href="${href}" xlink:href="${href}" x="${x}" y="${y}" width="${w}" height="${height}" preserveAspectRatio="xMinYMid meet" filter="url(#sh)"/>`;
}

type TeamL = { hero: number; crest: number; r: number; plate: number; stat: number; foot: number; top: number; cta?: number };

/** Ficha: la estrella a sangre, escudo, nombre en placa y dos cifras. Nada más. */
function teamCard(w: number, h: number, t: TeamPayload, logo: string, L: TeamL) {
  const star = t.team.star?.photo ?? null;
  const s = L.cta ? 1.15 : 1;
  const [f1] = t.facts;
  const out = [
    stage(w, h, t.stadium ?? t.photo, 0.55, !!t.team.star?.photo),
    watermark(w, 560, t.league.logo, L.top),
    star ? heroPhoto(0, 0, w, L.hero, star) : `<g filter="url(#sh)">${crest(w / 2, L.hero * 0.5, 170, t.team)}</g>`,
    grid(w, L.crest, h),
    star ? crest(w / 2, L.crest, L.r, t.team) : "",
    namePlate(w / 2, L.plate, t.team.name, Math.round(50 * s), w - 2 * PAD),
    stat(w * 0.28, L.stat, t.big, t.bigLabel, Math.round(118 * s), w * 0.42),
    f1 ? stat(w * 0.72, L.stat, f1[0], f1[1], Math.round(118 * s), w * 0.42) : "",
    `<line x1="${w / 2}" y1="${L.stat - 90 * s}" x2="${w / 2}" y2="${L.stat + 50 * s}" stroke="#ffffff" stroke-opacity="0.2" stroke-width="2"/>`,
  ];
  if (L.cta) out.push(`<rect x="190" y="${L.cta}" width="700" height="58" rx="29" fill="${GOLD}"/>`, txt(w / 2, L.cta + 39, "MÁS DATOS EN DELDEPORTE.COM", 26, INK, 'text-anchor="middle" letter-spacing="1"'));
  out.push(
    credits(w, L.foot, [t.credits, L.cta ? "" : "deldeporte.com/analytics"].filter(Boolean).join(" · ")),
    logoOnly(CORNER, L.top, logo, 56),
  );
  return `${open(w, h)}${out.join("\n")}\n</svg>`;
}

export function teamPostSvg(t: TeamPayload, logo: string) {
  return teamCard(POST.w, POST.h, t, logo, { hero: 1060, crest: 905, r: 74, plate: 1000, stat: 1215, foot: 1326, top: 22 });
}

/** Historia: todo el texto entre los 250 px de arriba y de abajo que tapa la interfaz. */
export function teamStorySvg(t: TeamPayload, logo: string) {
  return teamCard(STORY.w, STORY.h, t, logo, { hero: 1380, crest: 1100, r: 82, plate: 1206, stat: 1430, foot: 1666, top: 260, cta: 1566 });
}

/**
 * Horario en las 5 ciudades como cápsulas discretas en una sola fila: ciudad pequeña en dorado y hora
 * en blanco al lado. Información de servicio: se lee bien pero no compite con los datos.
 */
function timeStrip(w: number, y: number, s: number, times: { label: string; time: string }[]) {
  const gap = 10 * s;
  const cw = (w - 2 * PAD - gap * (times.length - 1)) / times.length;
  const hgt = 40 * s;
  const out: string[] = [];
  times.forEach((t, i) => {
    const x = PAD + i * (cw + gap);
    const cx = x + cw / 2;
    const label = t.label === "ESP" ? "MADRID" : t.label;
    out.push(
      `<rect x="${x}" y="${y - hgt / 2}" width="${cw}" height="${hgt}" rx="${hgt / 2}" fill="#ffffff" fill-opacity="0.08"/>`,
      `<text x="${cx}" y="${y + 7 * s}" font-family="${F}" text-anchor="middle"><tspan font-size="${Math.round(14 * s)}" font-weight="800" fill="${GOLD}" letter-spacing="1">${esc(label)}</tspan><tspan dx="${8 * s}" font-size="${Math.round(21 * s)}" font-weight="700" fill="#ffffff" fill-opacity="0.9">${esc(t.time)}</tspan></text>`,
    );
  });
  return out.join("");
}

/**
 * Datos de Analytics como barras enfrentadas: cifra grande a cada lado, etiqueta en medio y una barra
 * partida en proporción; el mejor de cada dato en dorado. Se distingue a simple vista del horario.
 */
function statBars(w: number, y: number, s: number, label: string, a: string, b: string, va: number, vb: number, aBest: boolean | null) {
  const x0 = PAD + 130 * s;
  const x1 = w - PAD - 130 * s;
  const total = va + vb || 1;
  const split = x0 + (x1 - x0) * (va / total);
  const bh = 12 * s;
  const by = y - bh / 2 - 12 * s;
  const ca = aBest === true ? GOLD : "#ffffff";
  const cb = aBest === false ? GOLD : "#ffffff";
  return [
    txt(w / 2, by - 12 * s, label.toUpperCase(), Math.round(17 * s), "#ffffff", 'text-anchor="middle" letter-spacing="3" opacity="0.75"'),
    `<rect x="${x0}" y="${by}" width="${Math.max(0, split - x0 - 3)}" height="${bh}" rx="${bh / 2}" fill="${ca}" fill-opacity="${aBest === true ? 1 : 0.35}"/>`,
    `<rect x="${split + 3}" y="${by}" width="${Math.max(0, x1 - split - 3)}" height="${bh}" rx="${bh / 2}" fill="${cb}" fill-opacity="${aBest === false ? 1 : 0.35}"/>`,
    txt(PAD + 4, y, a, Math.round(44 * s), ca),
    txt(w - PAD - 4, y, b, Math.round(44 * s), cb, 'text-anchor="end"'),
  ].join("");
}

type DuelL = { hero: [number, number]; box: number; crest: number; r: number; name: number; times: number; rows: number; step: number; foot: number; top: number; cta?: number };

/** Cara a cara: las dos estrellas, escudos con VS, la hora y tres cifras clave. */
function duelCard(w: number, h: number, d: DuelPayload, logo: string, L: DuelL) {
  const k = kickoffTimes(d.kickoff);
  const s = L.r / 80;
  const half = w / 2;
  const [y0, y1] = L.hero;
  const out = [stage(w, h, d.stadium ?? d.photo, 0.55, !!(d.a.star?.photo || d.b.star?.photo)), watermark(w, 560, d.league.logo, L.top)];
  if (d.a.star?.photo) out.push(heroPhoto(0, y0, half + 50, y1 - y0, d.a.star.photo, "right"));
  if (d.b.star?.photo) out.push(heroPhoto(half - 50, y0, half + 50, y1 - y0, d.b.star.photo, "left"));
  // Sin foto del jugador queda el estadio de fondo; el escudo va siempre junto al nombre del club.
  const bs = 66;
  out.push(
    grid(w, L.box, h),
    // Marco con un hueco arriba para el logotipo de la competición.
    `<path d="M${half - bs} ${L.box}H${PAD + 20}Q${PAD} ${L.box} ${PAD} ${L.box + 20}V${L.rows + L.step * 2 + 30 * s}M${half + bs} ${L.box}H${w - PAD - 20}Q${w - PAD} ${L.box} ${w - PAD} ${L.box + 20}V${L.rows + L.step * 2 + 30 * s}" stroke="#ffffff" stroke-opacity="0.45" stroke-width="2" fill="none"/>`,
    leagueBadge(half - bs / 2 - 4, L.box - bs / 2, bs, d.league.logo),
    crest(PAD + 60 + L.r, L.crest, L.r, d.a),
    crest(w - PAD - 60 - L.r, L.crest, L.r, d.b),
    txt(half, L.crest + 10 * s, "VS", Math.round(96 * s), GOLD, 'text-anchor="middle" filter="url(#sh)"'),
  );
  if (k) out.push(txt(half, L.crest + 62 * s, k.day === "HOY" ? "HOY" : k.day, Math.round(30 * s), "#ffffff", 'text-anchor="middle" letter-spacing="3"'));
  // El nombre va centrado bajo su escudo: no puede pasar del borde ni del «VS».
  const nameW = 2 * (60 + L.r) + 10;
  const A = d.a.name.toUpperCase();
  const B = d.b.name.toUpperCase();
  out.push(
    txt(PAD + 60 + L.r, L.name, A, fitSize(A, nameW, Math.round(34 * s)), "#ffffff", 'text-anchor="middle"'),
    txt(w - PAD - 60 - L.r, L.name, B, fitSize(B, nameW, Math.round(34 * s)), "#ffffff", 'text-anchor="middle"'),
  );
  if (k) out.push(timeStrip(w, L.times, s, k.times));
  const rows: [string, string, string, number, number][] = [
    ["Power DelDeporte", n1(d.a.power), n1(d.b.power), d.a.power, d.b.power],
    ["Goles por partido", n1(d.a.gf), n1(d.b.gf), d.a.gf, d.b.gf],
    ["Victorias", pct(d.a.win), pct(d.b.win), d.a.win, d.b.win],
  ];
  rows.forEach(([label, a, b, va, vb], i) => {
    out.push(statBars(w, L.rows + i * L.step, s, label, a, b, va, vb, va === vb ? null : va > vb));
  });
  if (L.cta) out.push(`<rect x="190" y="${L.cta}" width="700" height="58" rx="29" fill="${GOLD}"/>`, txt(half, L.cta + 39, "ANÁLISIS COMPLETO EN DELDEPORTE.COM", 24, INK, 'text-anchor="middle" letter-spacing="1"'));
  const foot = [d.credits, L.cta ? "" : "deldeporte.com/analytics"].filter(Boolean).join(" · ");
  out.push(credits(w, L.foot, foot), logoOnly(CORNER, L.top, logo, 56));
  return `${open(w, h)}${out.join("\n")}\n</svg>`;
}

export function duelPostSvg(d: DuelPayload, logo: string) {
  return duelCard(POST.w, POST.h, d, logo, { hero: [0, 900], box: 800, crest: 910, r: 76, name: 1016, times: 1062, rows: 1156, step: 70, foot: 1336, top: 22 });
}

export function duelStorySvg(d: DuelPayload, logo: string) {
  return duelCard(STORY.w, STORY.h, d, logo, { hero: [0, 1100], box: 980, crest: 1092, r: 84, name: 1206, times: 1258, rows: 1366, step: 82, foot: 1666, top: 260, cta: 1578 });
}

export const WIDE = { w: 1200, h: 675 } as const;
/** Portada horizontal (16:9) para la nota de previa en la web. */
export function duelWideSvg(d: DuelPayload, logo: string) {
  const { w, h } = WIDE;
  const k = kickoffTimes(d.kickoff, 0);
  const A = d.a.name.toUpperCase();
  const B = d.b.name.toUpperCase();
  return `${open(w, h)}${stage(w, h, d.stadium ?? d.photo, 0.45, !!(d.a.star?.photo || d.b.star?.photo))}
${d.a.star?.photo ? heroPhoto(0, 0, w / 2 + 90, h - 110, d.a.star.photo, "right") : ""}${d.b.star?.photo ? heroPhoto(w / 2 - 90, 0, w / 2 + 90, h - 110, d.b.star.photo, "left") : ""}
${leagueBadge(64, 150, 50, d.league.logo)}
${crest(170, h - 262, 60, d.a)}${crest(w - 170, h - 262, 60, d.b)}
${txt(w / 2, h - 240, "VS", 72, GOLD, 'text-anchor="middle" filter="url(#sh)"')}
${k ? txt(w / 2, h - 196, k.day, 26, "#ffffff", 'text-anchor="middle" letter-spacing="3" filter="url(#sh)"') : ""}
${txt(64, h - 160, A, fitSize(A, 470, 42), "#ffffff")}
${txt(w - 64, h - 160, B, fitSize(B, 470, 42), "#ffffff", 'text-anchor="end"')}
${timeRow(64, h - 50, w - 128, d.kickoff, 24)}
${brand(w, 22, logo)}
</svg>`;
}

type ListL = { top: number; hero: number; title: number; rows: number; rowH: number; foot: number; cta?: number };

/** Escudo pequeño sin placa: halo suave y sombra (se lee sobre el fondo oscuro). */
function miniCrest(cx: number, cy: number, r: number, href?: string | null, name = "") {
  const glow = `<circle cx="${cx}" cy="${cy}" r="${r * 1.25}" fill="url(#halo)"/>`;
  if (href) return `${glow}<image href="${href}" xlink:href="${href}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid meet" filter="url(#sh)"/>`;
  return `${glow}<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${GOLD}" stroke-width="3"/>${txt(cx, cy + r * 0.3, shortName(name).slice(0, 3), Math.round(r * 0.7), "#ffffff", 'text-anchor="middle"')}`;
}

/** Escudo gigante translúcido de fondo (marca de agua del protagonista). */
/**
 * Logotipo de la competición como marca de agua, esquinado arriba a la derecha y cortado por el borde,
 * para no quitarle protagonismo al jugador o al escudo del centro.
 */
function watermark(w: number, size: number, href?: string | null, top = 0) {
  if (!href) return "";
  return `<image href="${href}" xlink:href="${href}" x="${w - size * 0.66}" y="${top - size * 0.3}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet" opacity="0.2"/>`;
}

/**
 * Lista de 5 al estilo de las cuentas grandes: el protagonista a sangre arriba (o su escudo enorme),
 * el titular grande encima de la foto y la tabla limpia, con escudos grandes y cifras grandes.
 */
function listCard(w: number, h: number, p: ListPayload, logo: string, L: ListL) {
  const results = p.mode === "resultados";
  const lead = p.rows[0];
  const leadCrest = p.heroCrest ?? lead?.crest ?? null;
  const out = [stage(w, h, p.stadium ?? p.photo, 0.45, !!p.star?.photo)];
  out.push(watermark(w, 560, p.league.logo, L.top));
  if (p.star?.photo) out.push(heroPhoto(0, 0, w, L.hero, p.star.photo));
  else if (leadCrest) out.push(miniCrest(w / 2, L.hero * 0.42, L.hero * 0.26, leadCrest, lead?.name));
  const T = p.title.toUpperCase();
  out.push(
    txt(w / 2, L.title, T, fitSize(T, w - 2 * PAD, 88), "#ffffff", 'text-anchor="middle" filter="url(#sh)"'),
    leagueBadge(w / 2 - 200, L.title + 26, 46, p.league.logo),
    txt(w / 2 - 142, L.title + 62, p.subtitle.toUpperCase(), fitSize(p.subtitle.toUpperCase(), 540, 30), GOLD, 'letter-spacing="3" filter="url(#sh)"'),
  );
  const x0 = PAD;
  const x1 = w - PAD;
  const c1 = x1 - 250;
  const c2 = x1 - 80;
  if (!results) {
    out.push(
      txt(c1, L.rows - 14, p.cols[0].toUpperCase(), 22, "#ffffff", 'text-anchor="middle" letter-spacing="2" opacity="0.8"'),
      p.cols[1] ? txt(c2, L.rows - 14, p.cols[1].toUpperCase(), 22, "#ffffff", 'text-anchor="middle" letter-spacing="2" opacity="0.8"') : "",
    );
  }
  const hot = p.mode === "descenso" ? "#d93025" : GREEN;
  p.rows.slice(0, 5).forEach((r, i) => {
    const y = L.rows + i * L.rowH;
    const cy = y + L.rowH / 2;
    const cr = L.rowH * 0.36;
    out.push(`<rect x="0" y="${y}" width="${w}" height="${L.rowH}" fill="${INK}" fill-opacity="${i % 2 ? 0.55 : 0.7}"/>`);
    if (r.hl) out.push(`<rect x="0" y="${y}" width="14" height="${L.rowH}" fill="${hot}"/><rect x="0" y="${y}" width="${w}" height="${L.rowH}" fill="${hot}" fill-opacity="0.22"/>`);
    out.push(`<line x1="${x0}" y1="${y + L.rowH}" x2="${x1}" y2="${y + L.rowH}" stroke="#ffffff" stroke-opacity="0.22" stroke-width="2"/>`);
    if (results) {
      const A = shortName(r.name).toUpperCase();
      const B = shortName(r.name2 ?? "").toUpperCase();
      out.push(
        miniCrest(x0 + cr + 6, cy, cr, r.crest, r.name),
        txt(x0 + 2 * cr + 26, cy + 12, A, fitSize(A, 250, 34), "#ffffff"),
        txt(w / 2, cy + 22, r.v1, 66, GOLD, 'text-anchor="middle"'),
        txt(x1 - 2 * cr - 26, cy + 12, B, fitSize(B, 250, 34), "#ffffff", 'text-anchor="end"'),
        miniCrest(x1 - cr - 6, cy, cr, r.crest2, r.name2),
      );
      return;
    }
    const N = r.name.toUpperCase();
    const nx = x0 + 96 + 2 * cr;
    out.push(
      r.rank != null ? txt(x0 + 52, cy + 14, `${r.rank}.`, 36, "#ffffff", 'text-anchor="end"') : "",
      miniCrest(x0 + 80 + cr, cy, cr, r.crest, r.name),
      txt(nx, cy + 14, N, fitSize(N, c1 - 70 - nx, 42), "#ffffff", 'filter="url(#sh)"'),
      txt(c1, cy + 16, r.v1, 46, r.hl && p.mode !== "descenso" ? GOLD : "#ffffff", 'text-anchor="middle"'),
      r.v2 ? txt(c2, cy + 16, r.v2, 46, r.hl && p.mode !== "descenso" ? GOLD : "#ffffff", 'text-anchor="middle"') : "",
    );
  });
  if (L.cta) out.push(`<rect x="190" y="${L.cta}" width="700" height="56" rx="28" fill="${GOLD}"/>`, txt(w / 2, L.cta + 38, "MÁS DATOS EN DELDEPORTE.COM", 26, INK, 'text-anchor="middle" letter-spacing="1"'));
  out.push(credits(w, L.foot, [p.note, p.credits].filter(Boolean).join(" · ")), logoOnly(CORNER, L.top, logo, 56));
  return `${open(w, h)}${out.join("\n")}\n</svg>`;
}

export function listPostSvg(p: ListPayload, logo: string) {
  return listCard(POST.w, POST.h, p, logo, { top: 40, hero: 860, title: 660, rows: 806, rowH: 98, foot: 1334 });
}
export function listStorySvg(p: ListPayload, logo: string) {
  return listCard(STORY.w, STORY.h, p, logo, { top: 260, hero: 1150, title: 920, rows: 1066, rowH: 100, foot: 1666, cta: 1586 });
}

export function cardSvg(p: CardPayload, format: "post" | "story" | "wide", logo: string) {
  if (p.kind === "lista") return format === "story" ? listStorySvg(p, logo) : listPostSvg(p, logo);
  if (p.kind === "duelo")
    return format === "wide"
      ? duelWideSvg(p, logo)
      : format === "post"
        ? duelPostSvg(p, logo)
        : duelStorySvg(p, logo);
  if (format === "wide") throw new Error("La portada horizontal solo existe para el Duelo");
  return format === "post" ? teamPostSvg(p, logo) : teamStorySvg(p, logo);
}

// ── Datos del día (solo los que son ciertos) ────────────────────────────────
export type TeamStats = {
  winStreak: number;
  unbeatenStreak: number;
  gfAvg: number;
  gaAvg: number;
  winRate: number;
  cleanSheetRate: number;
  sample: number;
  powerRank: number;
  powerMove: number | null;
  attackRank: number;
  defenceRank: number;
  title: number | null;
  points: number | null;
  played: number | null;
};
const ord = (n: number) => `${n}.º`;

/** Hechos destacables ciertos, de más a menos llamativo. */
export function teamFacts(s: TeamStats, league: string) {
  const out: { big: string; label: string; weight: number }[] = [];
  if (s.title !== null && s.title >= 15)
    out.push({
      big: `${n1(s.title).replace(",0", "")}%`,
      label: `de probabilidad de ganar ${league}`,
      weight: s.title,
    });
  if (s.winStreak >= 3)
    out.push({
      big: String(s.winStreak),
      label: "victorias seguidas",
      weight: 40 + s.winStreak * 5,
    });
  if (s.unbeatenStreak >= 5)
    out.push({
      big: String(s.unbeatenStreak),
      label: "partidos sin perder",
      weight: 30 + s.unbeatenStreak * 3,
    });
  if (s.attackRank === 1)
    out.push({
      big: n1(s.gfAvg),
      label: `goles por partido: mejor ataque de ${league}`,
      weight: 55,
    });
  if (s.defenceRank === 1)
    out.push({
      big: n1(s.gaAvg),
      label: `goles recibidos por partido: mejor defensa de ${league}`,
      weight: 50,
    });
  if (s.powerRank <= 3)
    out.push({
      big: ord(s.powerRank),
      label: `en el Power DelDeporte de ${league}`,
      weight: 35 - s.powerRank,
    });
  if (s.powerMove !== null && s.powerMove >= 3)
    out.push({
      big: `+${s.powerMove}`,
      label: "puestos en el Power en 28 días",
      weight: 30 + s.powerMove,
    });
  if (s.cleanSheetRate >= 50)
    out.push({
      big: `${Math.round(s.cleanSheetRate)}%`,
      label: "de partidos con portería a cero",
      weight: 25,
    });
  if (s.winRate >= 70)
    out.push({
      big: `${Math.round(s.winRate)}%`,
      label: `de victorias en sus últimos ${s.sample}`,
      weight: 20 + s.winRate / 10,
    });
  return out.sort((a, b) => b.weight - a.weight);
}

/** Elección estable por día entre los mejores datos (cambia cada día, no en cada carga). */
export function pickByDay<T>(list: T[], seed: string, top = 3): T | null {
  if (!list.length) return null;
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % Math.min(top, list.length)]!;
}

// ── Textos del post ──────────────────────────────────────────────────────────
const tag = (s: string) => "#" + plain(s).replace(/[^a-z0-9]/g, "");
export function cardCaption(p: CardPayload) {
  if (p.kind === "lista") {
    const icon = { titulo: "🏆", descenso: "🚨", goleadores: "⚽", resultados: "📋" }[p.mode];
    const ask = {
      titulo: "¿Quién se lleva la liga? Comenta 👇",
      descenso: "¿Quién se salva? Comenta 👇",
      goleadores: "¿Quién termina como máximo goleador? Comenta 👇",
      resultados: "¿Qué resultado te sorprendió más? Comenta 👇",
    }[p.mode];
    const lines = p.rows.slice(0, 5).map((r) =>
      p.mode === "resultados"
        ? `• ${r.name} ${r.v1} ${r.name2}`
        : `${r.rank ?? "•"}. ${r.name} · ${r.v1} ${p.cols[0].toLowerCase()}${r.v2 ? ` · ${r.v2} ${(p.cols[1] ?? "").toLowerCase().replace(/^%\s*/, r.v2.endsWith("%") ? "de " : "% ")}` : ""}`,
    );
    const teams = p.mode === "goleadores" ? [] : p.rows.slice(0, 2).map((r) => tag(r.name));
    return [
      `${icon} ${p.title} | ${p.league.name}`,
      ``,
      ...lines,
      ``,
      ask,
      `${p.note}`,
      `Más datos en deldeporte.com (enlace en la bio)`,
      ``,
      [tag(p.league.name), ...teams, "#futbol", "#DelDeporte"].join(" "),
    ].join("\n");
  }
  if (p.kind === "duelo") {
    const k = kickoffTimes(p.kickoff);
    const w = k
      ? `${k.day === "HOY" ? "Hoy" : k.day} | ${k.times.map((t) => `${t.label === "BS AS" ? "Bs As" : t.label} ${t.time}`).join(" · ")}`
      : "";
    return [
      `⚔️ ${p.a.name} vs ${p.b.name} | ${p.league.name}${w ? `\n🕒 ${w}` : ""}`,
      ``,
      `📊 Así llegan (últimos ${p.sample} partidos):`,
      `⚽ Goles a favor: ${n1(p.a.gf)} vs ${n1(p.b.gf)}`,
      `🧱 Goles en contra: ${n1(p.a.ga)} vs ${n1(p.b.ga)}`,
      `🏆 Victorias: ${pct(p.a.win)} vs ${pct(p.b.win)}`,
      `📈 Power DelDeporte: ${n1(p.a.power)} vs ${n1(p.b.power)}`,
      p.h2h ? `🔁 ${p.h2h}` : "",
      ``,
      `¿Quién se lo lleva? Comenta 👇`,
      `Análisis completo en deldeporte.com (enlace en la bio)`,
      ``,
      [tag(p.a.name), tag(p.b.name), tag(p.league.name), "#futbol", "#DelDeporte"].join(" "),
    ]
      .filter((l, i, a) => l !== "" || a[i - 1] !== "")
      .join("\n");
  }
  return [
    `📈 ${p.team.name}: ${p.big} ${p.bigLabel}`,
    ``,
    ...p.facts.map(([v, l]) => `• ${v} ${l}`),
    ``,
    `${p.note}`,
    `Más datos en deldeporte.com (enlace en la bio)`,
    ``,
    [tag(p.team.name), tag(p.league.name), "#futbol", "#datos", "#DelDeporte"].join(" "),
  ].join("\n");
}
