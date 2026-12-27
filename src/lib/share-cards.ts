import type { Analysis } from "./analytics/football";
import { chance, day, fmt, kickoffTime } from "./analytics/format";
import type { MatchCenter } from "./analytics/match.server";
import { LINE_NAME } from "./profiles/clubs";
import type { ClubProfile, DuelSide, PlayerProfile } from "./profiles/profiles.server";
import type { ArticleRow } from "./articles.functions";
import { CATEGORY_MAP } from "./categories";
import { hasReadyCover } from "./cover-delivery";
import { footballLabel, footballRegion } from "./football-region";
import { publicSectionMeta } from "./public-sections";
import type { ShareCard, StoryCard } from "./share-card";

const sourceOf = (archive: { license: string } | null) => `Datos: ${!archive ? "API-Sports" : archive.license === "CC0-1.0" ? "OpenFootball (CC0)" : "OpenFootball (CC0) y Jingbifen, jingbifen.net (CC BY 4.0)"}.`;
const PAST = (last: string | null) => `Partidos ya jugados hasta el ${day(last)}. No es un pronóstico. +18.`;

export function comparisonCard(data: Analysis, nameA: string, nameB: string): ShareCard {
  return {
    kicker: data.league.name, title: [nameA, nameB], crests: [nameA, nameB], columns: [nameA, nameB],
    rows: ["win", "winDraw", "over25", "btts", "clean"].flatMap((id) => { const m = data.markets.find((x) => x.id === id); return m ? [{ label: m.label, values: [`${m.a.hits} de ${m.a.of}`, `${m.b.hits} de ${m.b.of}`] }] : []; }),
    note: PAST(data.coverage.last), source: sourceOf(data.archive),
  };
}
export function powerCard(data: Analysis): ShareCard {
  return {
    kicker: data.league.name, title: ["Power Ranking"], crests: [data.power[0]!.name],
    rows: data.power.slice(0, 6).map((r, i) => ({ label: `${i + 1}. ${r.name}`, values: [r.power.toFixed(1)], bar: r.power })),
    note: `Índice propio de DelDeporte, de 0 a 100, que ajusta los resultados según el rival. Hasta el ${day(data.coverage.last)}.`, source: sourceOf(data.archive),
  };
}
export function titleCard(data: Analysis): ShareCard {
  const o = data.outlook!, rows = [...o.rows].sort((a, b) => b.title - a.title || b.expected - a.expected).slice(0, 6), top = Math.max(rows[0]!.title, 1);
  return {
    kicker: `${data.league.name} ${o.season}-${String(o.season + 1).slice(2)}`, title: ["¿Quién será campeón?"], crests: [rows[0]!.name],
    rows: rows.map((r) => ({ label: r.name, values: [chance(r.title)], bar: (100 * r.title) / top })),
    note: `Estimación de nuestro modelo con datos hasta el ${day(o.asOf + "T12:00:00Z")}. No es una garantía ni una recomendación de apuesta.`, source: sourceOf(data.archive),
  };
}
export function matchCard(d: MatchCenter): ShareCard {
  const m = d.match, a = d.analysis?.a?.summary, b = d.analysis?.b?.summary;
  const row = (label: string, x: string | number, y: string | number) => ({ label, values: [String(x), String(y)] });
  return {
    kicker: `${m.league.name} · ${kickoffTime(m.kickoff)} (CDMX)`, title: [m.home, m.away], crests: [m.home, m.away], columns: [m.home, m.away],
    rows: a?.sample && b?.sample ? [row("Partidos analizados", a.sample, b.sample), row("Victorias", a.wins, b.wins), row("Puntos por partido", fmt(a.pointsAvg, 2), fmt(b.pointsAvg, 2)), row("Goles a favor", fmt(a.gfAvg, 2), fmt(b.gfAvg, 2)), row("Goles en contra", fmt(a.gaAvg, 2), fmt(b.gaAvg, 2))] : [],
    note: d.analysis ? PAST(d.analysis.coverage.last) : "Análisis previo del partido en DelDeporte.", source: d.analysis ? sourceOf(d.analysis.archive) : undefined,
  };
}
export function clubCard(d: ClubProfile): ShareCard {
  const s = d.stats!, r = s.recent, t = s.table;
  return {
    kicker: d.league.name, title: [d.name], crests: [d.name],
    rows: [
      { label: `Últimos ${r.sample}: ganó, empató, perdió`, values: [`${r.wins}-${r.draws}-${r.losses}`] },
      { label: "Puntos por partido", values: [fmt(r.points, 2)] },
      { label: "Goles a favor por partido", values: [fmt(r.gf, 2)] },
      { label: "Goles en contra por partido", values: [fmt(r.ga, 2)] },
      ...(t ? [{ label: "Posición calculada", values: [`${t.position} de ${t.teams}`] }] : []),
      ...(s.power ? [{ label: "Power Ranking DelDeporte", values: [`${s.power.rank} de ${s.power.of}`] }] : []),
    ],
    note: PAST(s.last), source: s.source,
  };
}
export function squadCard(d: ClubProfile): ShareCard {
  const f = d.figures!;
  return {
    kicker: "Radiografía de la plantilla", title: [d.name], crests: [d.name],
    rows: [
      { label: "Edad promedio", values: [`${fmt(f.age)} años`] }, { label: "Jugadores", values: [String(f.size)] },
      { label: "21 años o menos", values: [String(f.young)] }, { label: "30 años o más", values: [String(f.veterans)] },
      { label: "Nacionalidades", values: [String(f.nations.length)] }, { label: "País con más jugadores", values: [`${f.nations[0]!.name} (${f.nations[0]!.count})`] },
    ],
    note: `Plantilla con cambios hasta el ${day(d.facts.squadDate + "T12:00:00Z")}.`, source: "Datos: Wikidata y Wikipedia (CC BY-SA 4.0).",
  };
}
export function playerCard(d: PlayerProfile): ShareCard {
  const teams = [...new Set(d.career.filter((x) => !x.national).map((x) => x.team))];
  return {
    kicker: d.clubInfo.name, title: [d.name], number: d.no,
    rows: [
      { label: "Posición", values: [LINE_NAME[d.line]] }, { label: "Edad", values: [`${d.age} años`] },
      ...(d.countries[0] ? [{ label: "Nacionalidad deportiva", values: [d.countries[0]] }] : []),
      ...(d.height ? [{ label: "Estatura", values: [`${(d.height / 100).toFixed(2)} m`] }] : []),
      ...(teams.length ? [{ label: "Equipos en su trayectoria", values: [String(teams.length)] }] : []),
      ...(d.squadAge ? [{ label: `Edad promedio de ${d.clubInfo.name}`, values: [`${fmt(d.squadAge)} años`] }] : []),
    ],
    note: "Ficha, trayectoria y noticias en DelDeporte.", source: "Datos: Wikidata y Wikipedia (CC BY-SA 4.0).",
  };
}
export function duelCard(league: string, a: DuelSide, b: DuelSide): ShareCard {
  const row = (label: string, x: number, y: number, d = 2) => ({ label, values: [fmt(x, d), fmt(y, d)] });
  return {
    kicker: `${league} · ¿Quién llega mejor?`, title: [a.fan, b.fan], crests: [a.name, b.name], columns: [a.fan, b.fan],
    rows: [row("Partidos analizados", a.sample, b.sample, 0), row("Puntos por partido", a.points, b.points), row("Goles a favor", a.gf, b.gf), row("Goles en contra", a.ga, b.ga)],
    note: PAST(a.last > b.last ? a.last : b.last), source: "Promedios calculados por DelDeporte con sus últimos partidos de liga.",
  };
}
/** The photograph comes from our own address, the only one a browser lets us draw. */
export function storyCard(article: ArticleRow): StoryCard {
  const known = CATEGORY_MAP[article.category as keyof typeof CATEGORY_MAP];
  return {
    section: known ? publicSectionMeta(known.slug).name : "Noticias",
    label: article.category === "futbol" ? footballRegion(footballLabel(article))?.name : null,
    headline: article.title,
    photo: hasReadyCover(article) ? `/api/public/article-image?article=${article.id}` : null,
    credit: String((article as { image_credit?: string | null }).image_credit ?? "").trim() || undefined,
    author: article.author || "Redacción DelDeporte",
    date: new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Mexico_City" }).format(new Date(article.published_at)),
  };
}
