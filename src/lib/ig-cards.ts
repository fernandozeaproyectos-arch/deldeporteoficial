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
};
export type CardPayload = DuelPayload | TeamPayload;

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
export const leagueLogoUrl = (id: number) =>
  `https://media.api-sports.io/football/leagues/${id}.png`;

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
function background(w: number, h: number, photo: string | null, logo: string, headerY: number) {
  const pic = photo
    ? `<image href="${photo}" xlink:href="${photo}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMin slice"/>`
    : `<rect width="${w}" height="${h}" fill="${INK2}"/>`;
  return `<defs>
  <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${INK}" stop-opacity="0.6"/>
    <stop offset="0.25" stop-color="${INK}" stop-opacity="0.35"/>
    <stop offset="0.52" stop-color="${INK}" stop-opacity="0.9"/>
    <stop offset="1" stop-color="${INK}" stop-opacity="0.98"/>
  </linearGradient>
  <linearGradient id="tint" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${GREEN}" stop-opacity="0.22"/>
    <stop offset="1" stop-color="${INK2}" stop-opacity="0"/>
  </linearGradient>
</defs>
<rect width="${w}" height="${h}" fill="${INK}"/>
${pic}
<rect width="${w}" height="${h}" fill="url(#shade)"/>
<rect width="${w}" height="${h}" fill="url(#tint)"/>
<image href="${logo}" xlink:href="${logo}" x="64" y="${headerY}" width="84" height="74" preserveAspectRatio="xMinYMin meet"/>
${txt(w - 64, headerY + 50, "DELDEPORTE.COM", 26, "#ffffff", 'text-anchor="end" letter-spacing="4"')}`;
}

function crest(cx: number, cy: number, r: number, s: CardSide) {
  const disc = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff"/>`;
  if (s.crest)
    return `${disc}<image href="${s.crest}" xlink:href="${s.crest}" x="${cx - r * 0.7}" y="${cy - r * 0.7}" width="${r * 1.4}" height="${r * 1.4}" preserveAspectRatio="xMidYMid meet"/>`;
  return `${disc}${txt(cx, cy + r * 0.22, s.short, Math.round(r * (s.short.length > 3 ? 0.5 : 0.6)), INK2, 'text-anchor="middle"')}`;
}

/** Logotipo de la competición sobre placa blanca (se lee sobre cualquier foto). */
function leagueBadge(x: number, y: number, size: number, logo?: string | null) {
  if (!logo) return `<rect x="${x}" y="${y}" width="10" height="${size}" fill="${GOLD}"/>`;
  const pad = size * 0.14;
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${size * 0.2}" fill="#ffffff"/><image href="${logo}" xlink:href="${logo}" x="${x + pad}" y="${y + pad}" width="${size - 2 * pad}" height="${size - 2 * pad}" preserveAspectRatio="xMidYMid meet"/>`;
}

/** Fila con la hora en los cinco husos. */
function timeRow(x: number, y: number, width: number, iso: string | null, big = 30) {
  const k = kickoffTimes(iso);
  if (!k) return "";
  const col = width / k.times.length;
  return k.times
    .map((t, i) => {
      const cx = x + col * i + col / 2;
      return `<rect x="${x + col * i + 4}" y="${y - big - 26}" width="${col - 8}" height="${big + 46}" rx="10" fill="#ffffff" fill-opacity="0.08"/>${txt(cx, y - big + 2, t.label, Math.round(big * 0.62), GOLD, 'text-anchor="middle" letter-spacing="2"')}${txt(cx, y + 10, t.time, fitSize(t.time, col - 20, big), "#ffffff", 'text-anchor="middle"')}`;
    })
    .join("");
}

const DOT: Record<string, string> = { G: GREEN, E: GOLD, P: "#7b8a82" };
function form(x: number, y: number, f: string[], anchor: "start" | "end") {
  const list = f.slice(-5);
  return list
    .map((r, i) => {
      const cx = anchor === "start" ? x + i * 40 : x - (list.length - 1 - i) * 40;
      return `<circle cx="${cx}" cy="${y}" r="15" fill="${DOT[r] ?? "#555"}"/>${txt(cx, y + 7, r, 18, r === "E" ? INK : "#ffffff", 'text-anchor="middle"')}`;
    })
    .join("");
}

type Row = {
  label: string;
  a: number;
  b: number;
  fmt: (n: number) => string;
  better: "high" | "low" | "none";
};
function bar(w: number, y: number, r: Row) {
  const half = 330;
  const cx = w / 2;
  const max = Math.max(r.a, r.b, 0.0001);
  const wa = Math.max(14, (r.a / max) * half);
  const wb = Math.max(14, (r.b / max) * half);
  const aBest = r.better === "high" ? r.a > r.b : r.better === "low" ? r.a < r.b : false;
  const bBest = r.better === "high" ? r.b > r.a : r.better === "low" ? r.b < r.a : false;
  const fill = (best: boolean) =>
    best ? `fill="${GOLD}"` : `fill="#ffffff" fill-opacity="${r.better === "none" ? 0.6 : 0.35}"`;
  return `${txt(cx, y, r.label.toUpperCase(), 22, "#ffffff", 'text-anchor="middle" letter-spacing="3" opacity="0.85"')}
  <rect x="${cx - 8 - wa}" y="${y + 18}" width="${wa}" height="22" rx="11" ${fill(aBest)}/>
  <rect x="${cx + 8}" y="${y + 18}" width="${wb}" height="22" rx="11" ${fill(bBest)}/>
  ${txt(cx - 8 - half - 16, y + 38, r.fmt(r.a), 34, aBest ? GOLD : "#ffffff", 'text-anchor="end"')}
  ${txt(cx + 8 + half + 16, y + 38, r.fmt(r.b), 34, bBest ? GOLD : "#ffffff")}`;
}

const n1 = (n: number) => n.toFixed(1).replace(".", ",");
const pct = (n: number) => `${Math.round(n)}%`;

function duelBody(w: number, top: number, d: DuelPayload, gap: number) {
  const nameW = 430;
  const A = d.a.name.toUpperCase();
  const B = d.b.name.toUpperCase();
  const parts: string[] = [];
  let y = top;
  const k = kickoffTimes(d.kickoff);
  const head = `${d.league.name} · CARA A CARA${k ? ` · ${k.day}` : ""}`.toUpperCase();
  parts.push(leagueBadge(64, y - 44, 60, d.league.logo));
  parts.push(
    txt(d.league.logo ? 140 : 90, y, head, fitSize(head, w - 220, 28), GOLD, 'letter-spacing="3"'),
  );
  if (k) {
    y += 100;
    parts.push(timeRow(64, y, w - 128, d.kickoff, 30));
  }
  y += 120;
  parts.push(
    crest(160, y, 62, d.a),
    crest(w - 160, y, 62, d.b),
    txt(w / 2, y + 26, "VS", 80, GOLD, 'text-anchor="middle"'),
  );
  y += 120;
  parts.push(
    txt(64, y, A, fitSize(A, nameW, 48), "#ffffff"),
    txt(w - 64, y, B, fitSize(B, nameW, 48), "#ffffff", 'text-anchor="end"'),
  );
  y += 56;
  parts.push(form(80, y, d.a.form, "start"), form(w - 80, y, d.b.form, "end"));
  y += 74 + gap;
  const rows: Row[] = [
    { label: "Power DelDeporte", a: d.a.power, b: d.b.power, fmt: n1, better: "high" },
    { label: "Goles a favor por partido", a: d.a.gf, b: d.b.gf, fmt: n1, better: "high" },
    { label: "Goles en contra por partido", a: d.a.ga, b: d.b.ga, fmt: n1, better: "low" },
    { label: "Victorias", a: d.a.win, b: d.b.win, fmt: pct, better: "high" },
    { label: "Partidos con más de 2,5 goles", a: d.a.over, b: d.b.over, fmt: pct, better: "none" },
  ];
  for (const r of rows) {
    parts.push(bar(w, y, r));
    y += 84 + gap;
  }
  return { svg: parts.join("\n"), y };
}

const open = (w: number, h: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;

export function duelPostSvg(d: DuelPayload, logo: string) {
  const { w, h } = POST;
  const body = duelBody(w, 350, d, 0);
  return `${open(w, h)}${background(w, h, d.photo, logo, 56)}
${body.svg}
${d.h2h ? txt(w / 2, h - 92, d.h2h, fitSize(d.h2h, w - 128, 26), "#ffffff", 'text-anchor="middle"') : ""}
${txt(w / 2, h - 50, `Últimos ${d.sample} partidos en esta competición · deldeporte.com`, 21, GOLD, 'text-anchor="middle"')}
</svg>`;
}

/** Historia: deja libres arriba (~250 px) y abajo (~250 px) para la interfaz de Instagram. */
export function duelStorySvg(d: DuelPayload, logo: string) {
  const { w, h } = STORY;
  const body = duelBody(w, 540, d, 8);
  return `${open(w, h)}${background(w, h, d.photo, logo, 250)}
${body.svg}
${d.h2h ? txt(w / 2, body.y + 16, d.h2h, fitSize(d.h2h, w - 128, 30), "#ffffff", 'text-anchor="middle"') : ""}
<rect x="170" y="${h - 400}" width="740" height="96" rx="48" fill="${GOLD}"/>
${txt(w / 2, h - 340, "ANÁLISIS COMPLETO EN DELDEPORTE.COM", 28, INK, 'text-anchor="middle"')}
${txt(w / 2, h - 270, `Últimos ${d.sample} partidos en esta competición · @deldeporte.oficial`, 24, "#ffffff", 'text-anchor="middle" opacity="0.85"')}
</svg>`;
}

function teamBody(w: number, top: number, t: TeamPayload, gap: number) {
  const parts: string[] = [];
  let y = top;
  const head = `${t.league.name} · DATO DEL DÍA`.toUpperCase();
  parts.push(
    leagueBadge(64, y - 44, 60, t.league.logo),
    txt(t.league.logo ? 140 : 90, y, head, fitSize(head, w - 220, 28), GOLD, 'letter-spacing="3"'),
  );
  y += 110;
  const N = t.team.name.toUpperCase();
  parts.push(crest(126, y - 18, 56, t.team), txt(206, y, N, fitSize(N, w - 280, 56), "#ffffff"));
  y += 70;
  parts.push(
    txt(80, y + 8, "RACHA", 22, "#ffffff", 'letter-spacing="3" opacity="0.8"'),
    form(222, y, t.team.form, "start"),
  );
  y += 200 + gap;
  parts.push(txt(64, y, t.big, fitSize(t.big, w - 128, 190), GOLD, 'letter-spacing="-3"'));
  y += 66;
  const L = t.bigLabel.toUpperCase();
  parts.push(txt(64, y, L, fitSize(L, w - 128, 34), "#ffffff", 'letter-spacing="2"'));
  y += 60 + gap;
  const colW = (w - 128) / Math.max(1, t.facts.length);
  t.facts.forEach(([v, l], i) => {
    const x = 64 + i * colW;
    parts.push(
      `<rect x="${x}" y="${y}" width="${colW - 20}" height="150" rx="14" fill="#ffffff" fill-opacity="0.08" stroke="${GREEN}" stroke-opacity="0.6"/>`,
    );
    parts.push(
      txt(x + 24, y + 70, v, fitSize(v, colW - 60, 52), "#ffffff"),
      txt(
        x + 24,
        y + 118,
        l.toUpperCase(),
        fitSize(l.toUpperCase(), colW - 56, 19),
        GOLD,
        'letter-spacing="1"',
      ),
    );
  });
  y += 150;
  return { svg: parts.join("\n"), y };
}

export function teamPostSvg(t: TeamPayload, logo: string) {
  const { w, h } = POST;
  const body = teamBody(w, 520, t, 0);
  return `${open(w, h)}${background(w, h, t.photo, logo, 56)}
${body.svg}
${txt(64, h - 50, t.note, fitSize(t.note, w - 128, 21), "#ffffff", 'opacity="0.8"')}
</svg>`;
}

export function teamStorySvg(t: TeamPayload, logo: string) {
  const { w, h } = STORY;
  const body = teamBody(w, 700, t, 36);
  return `${open(w, h)}${background(w, h, t.photo, logo, 250)}
${body.svg}
${txt(64, body.y + 60, t.note, fitSize(t.note, w - 128, 22), "#ffffff", 'opacity="0.8"')}
<rect x="170" y="${h - 400}" width="740" height="96" rx="48" fill="${GOLD}"/>
${txt(w / 2, h - 340, "MÁS DATOS EN DELDEPORTE.COM", 30, INK, 'text-anchor="middle"')}
${txt(w / 2, h - 270, "@deldeporte.oficial", 30, "#ffffff", 'text-anchor="middle"')}
</svg>`;
}

export const WIDE = { w: 1200, h: 675 } as const;
/** Portada horizontal (16:9) para la nota de previa en la web. */
export function duelWideSvg(d: DuelPayload, logo: string) {
  const { w, h } = WIDE;
  const k = kickoffTimes(d.kickoff, 0);
  const head = `${d.league.name} · PREVIA EN DATOS${k ? ` · ${k.day}` : ""}`.toUpperCase();
  const A = d.a.name.toUpperCase();
  const B = d.b.name.toUpperCase();
  return `${open(w, h)}${background(w, h, d.photo, logo, 40)}
${leagueBadge(64, h - 405, 54, d.league.logo)}
${txt(d.league.logo ? 134 : 88, h - 368, head, fitSize(head, w - 200, 26), GOLD, 'letter-spacing="3"')}
${crest(170, h - 262, 60, d.a)}${crest(w - 170, h - 262, 60, d.b)}
${txt(w / 2, h - 240, "VS", 72, GOLD, 'text-anchor="middle"')}
${txt(64, h - 160, A, fitSize(A, 470, 42), "#ffffff")}
${txt(w - 64, h - 160, B, fitSize(B, 470, 42), "#ffffff", 'text-anchor="end"')}
${timeRow(64, h - 50, w - 128, d.kickoff, 24)}
</svg>`;
}

export function cardSvg(p: CardPayload, format: "post" | "story" | "wide", logo: string) {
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
