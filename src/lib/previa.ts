// Previas originales de partidos a partir de DelDeporte Analytics, sin IA:
// plantillas fijas + datos reales de la ficha del partido (matchCenter).
// Si falta un dato, la frase se omite; si faltan los básicos, no hay previa.
import type { MatchCenter } from "./analytics/match.server";
import { matchSlug } from "./analytics/match-link";
import { clubPath, fanName } from "./profiles/clubs";
import { MIN_SAMPLE, kickoffTimes } from "./ig-cards";

const ORIGIN = "https://deldeporte.com";
const n1 = (n: number) => n.toFixed(1).replace(".", ",");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const p = (html: string) => `<p>${html}</p>`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const link = (path: string | null, text: string) =>
  path ? `<a href="${ORIGIN}${path}">${esc(text)}</a>` : esc(text);

/** Elige una variante estable por partido para que no todas las previas suenen igual. */
const variant = <T>(id: number, list: T[]) => list[id % list.length]!;

function dayLabel(iso: string) {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    weekday: "long",
    day: "numeric",
    month: "long",
  })
    .format(d)
    .replace(",", "");
  const k = kickoffTimes(iso, 0)!;
  const list = k.times.map(
    (t) =>
      `${t.time.replace(" (-1)", " del día anterior").replace(" (+1)", " del día siguiente")} en ${t.city}`,
  );
  return {
    day,
    times: `${list.slice(0, -1).join(", ")} y ${list[list.length - 1]}`,
    short: k.times.map((t) => `${t.label === "BS AS" ? "Bs As" : t.label} ${t.time}`).join(" · "),
  };
}

export type Previa = {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  keyFact: string;
};

/** Construye la previa o devuelve null si no hay datos suficientes. */
export function buildPrevia(center: MatchCenter): Previa | null {
  const { match: m, analysis: an, estimate } = center;
  if (m.state !== "next" || !an?.a || !an.b) return null;
  const A = an.a.summary;
  const B = an.b.summary;
  if (A.sample < MIN_SAMPLE || B.sample < MIN_SAMPLE) return null;
  if (A.gfAvg === null || A.gaAvg === null || B.gfAvg === null || B.gaAvg === null) return null;
  const avg = { a: [A.gfAvg, A.gaAvg], b: [B.gfAvg, B.gaAvg] } as const;
  const home = fanName(m.home);
  const away = fanName(m.away);
  const league = m.league.name;
  const when = dayLabel(m.kickoff);
  const power = (id: number) => {
    const i = an.power.findIndex((r) => r.id === id);
    return i < 0 ? null : { rank: i + 1, power: an.power[i]!.power };
  };
  const pa = power(an.a.team.id);
  const pb = power(an.b.team.id);
  const market = (id: string) => an.markets.find((x) => x.id === id);
  const over = market("over25");
  const btts = market("btts");
  const h = an.h2hRecord;

  // Dato clave: el más llamativo que sea cierto.
  const facts: { w: number; text: string; title: string }[] = [];
  // Las cifras de cada lado son de sus partidos en casa (local) o fuera (visitante).
  const streak = (name: string, s: typeof A, where: string) => {
    if (s.winStreak >= 3)
      facts.push({
        w: 40 + s.winStreak,
        text: `${name} encadena ${s.winStreak} victorias seguidas ${where}`,
        title: `${name} llega con ${s.winStreak} victorias seguidas ${where}`,
      });
    else if (s.unbeatenStreak >= 5)
      facts.push({
        w: 30 + s.unbeatenStreak,
        text: `${name} suma ${s.unbeatenStreak} partidos sin perder ${where}`,
        title: `${name}, ${s.unbeatenStreak} partidos sin perder ${where}`,
      });
  };
  streak(home, A, "en casa");
  streak(away, B, "fuera de casa");
  if (estimate && Math.max(estimate.home, estimate.away) >= 55) {
    const fav = estimate.home >= estimate.away ? home : away;
    const pct = Math.max(estimate.home, estimate.away);
    facts.push({
      w: 35,
      text: `el modelo de DelDeporte da a ${fav} un ${pct}% de probabilidad de ganar`,
      title: `${fav}, favorito según los datos`,
    });
  }
  if (h.sample >= 3 && (h.wins === h.sample || h.losses === h.sample))
    facts.push({
      w: 45,
      text: `${h.wins === h.sample ? home : away} ganó los últimos ${h.sample} enfrentamientos`,
      title: `${h.wins === h.sample ? home : away} ganó los últimos ${h.sample} duelos`,
    });
  facts.sort((x, y) => y.w - x.w);
  const key = facts[0];

  const title = key
    ? `Previa ${home} vs ${away}: ${key.title}`
    : variant(m.id, [
        `${home} vs ${away}: así llegan al partido de ${league}, según los datos`,
        `Previa ${home} vs ${away}: los números que marcan el partido`,
        `${home} recibe a ${away}: la previa en datos`,
      ]);
  const round = m.round ? ` (${m.round.replace(/^Regular Season - /i, "jornada ")})` : "";
  const excerpt = `${home} y ${away} se miden el ${when.day} en ${league}${round}. Repasamos cómo llegan con los datos de DelDeporte Analytics.`;

  const form = (
    name: string,
    s: typeof A,
    [gf, ga]: readonly [number, number],
    where: "en casa" | "fuera",
  ) => {
    const rec =
      s.home && where === "en casa" ? s.home : s.away && where === "fuera" ? s.away : null;
    const base = `${name} suma ${plural(s.wins, "victoria", "victorias")}, ${plural(s.draws, "empate", "empates")} y ${plural(s.losses, "derrota", "derrotas")} en sus últimos ${s.sample} partidos ${where}, con ${n1(gf)} goles a favor y ${n1(ga)} en contra por partido.`;
    const extra =
      rec && rec.sample >= 3 && rec.sample !== s.sample
        ? ` ${where === "en casa" ? "Como local" : "Como visitante"} lleva ${rec.wins} triunfos en ${rec.sample} partidos.`
        : "";
    return base + extra;
  };

  const blocks: string[] = [];
  blocks.push(
    p(
      variant(m.id, [
        `${link(clubPath(m.home), home)} y ${link(clubPath(m.away), away)} se enfrentan en ${esc(league)}${esc(round)} con ${key ? esc(key.text) : "dos dinámicas que conviene mirar de cerca"}. Estos son los datos que llegan al partido.`,
        `Llega un partido destacado de ${esc(league)}${esc(round)}: ${link(clubPath(m.home), home)} contra ${link(clubPath(m.away), away)}. ${key ? esc(key.text.charAt(0).toUpperCase() + key.text.slice(1)) + "." : "Repasamos la forma de los dos equipos."}`,
      ]),
    ),
  );
  blocks.push(p(`<strong>Horario:</strong> ${esc(when.short)}.`));
  blocks.push(`<h2>Así llegan</h2>`);
  blocks.push(p(esc(form(home, A, avg.a, "en casa"))));
  blocks.push(p(esc(form(away, B, avg.b, "fuera"))));
  if (pa && pb)
    blocks.push(
      p(
        esc(
          `En el Power DelDeporte, que mide la fuerza de cada equipo con sus resultados recientes, ${home} es ${pa.rank}.º con ${n1(pa.power)} puntos y ${away} es ${pb.rank}.º con ${n1(pb.power)}.`,
        ),
      ),
    );
  blocks.push(`<h2>Cara a cara</h2>`);
  blocks.push(
    p(
      esc(
        h.sample
          ? `En los últimos ${plural(h.sample, "enfrentamiento registrado", "enfrentamientos registrados")}, ${home} ganó ${h.wins}, ${away} ganó ${h.losses} y ${h.draws === 0 ? "no hubo empates" : h.draws === 1 ? "hubo 1 empate" : `hubo ${h.draws} empates`}, con ${h.gf} goles de ${home} y ${h.ga} de ${away}.`
          : `No hay enfrentamientos recientes entre ${home} y ${away} en la base de datos de DelDeporte para esta competición.`,
      ),
    ),
  );
  const goals: string[] = [];
  if (over && over.a.rate !== null && over.b.rate !== null)
    goals.push(
      `${home} superó los 2,5 goles en el ${Math.round(over.a.rate)}% de sus partidos recientes y ${away}, en el ${Math.round(over.b.rate)}%`,
    );
  if (btts && btts.a.rate !== null && btts.b.rate !== null)
    goals.push(
      `ambos marcaron en el ${Math.round(btts.a.rate)}% de los partidos de ${home} y en el ${Math.round(btts.b.rate)}% de los de ${away}`,
    );
  if (goals.length) {
    blocks.push(`<h2>Goles</h2>`);
    blocks.push(p(esc(goals.join("; ").replace(/^./, (c) => c.toUpperCase()) + ".")));
  }
  if (estimate) {
    blocks.push(`<h2>Qué dice el modelo</h2>`);
    blocks.push(
      p(
        esc(
          `El modelo estadístico de DelDeporte Analytics estima un ${estimate.home}% de probabilidad de victoria para ${home}, un ${estimate.draw}% para el empate y un ${estimate.away}% para ${away}. Es una estimación basada en resultados recientes, no una predicción segura: el fútbol no siempre sigue a los números.`,
        ),
      ),
    );
  }
  const matchUrl = `/analytics/partido/${matchSlug(m.home, m.away, m.id)}`;
  blocks.push(
    p(
      `Hora del partido: ${esc(when.times)}. Consulta el ${link(matchUrl, "análisis completo del partido")} en DelDeporte Analytics${clubPath(m.home) || clubPath(m.away) ? `, y las fichas de ${[clubPath(m.home) && link(clubPath(m.home), home), clubPath(m.away) && link(clubPath(m.away), away)].filter(Boolean).join(" y ")}` : ""}.`,
    ),
  );
  blocks.push(
    p(
      esc(
        `Datos: ${A.sample === B.sample ? `últimos ${A.sample} partidos` : "últimos partidos"} de cada equipo en ${league}, calculados por DelDeporte Analytics con resultados oficiales; no incluye alineaciones ni bajas.`,
      ),
    ),
  );
  return {
    slug: `previa-${matchSlug(m.home, m.away, m.id)}`,
    title: title.slice(0, 120),
    excerpt,
    content: blocks.join("\n\n"),
    keyFact: key?.text ?? "",
  };
}
