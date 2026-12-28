import { countryName, locale, tr } from "@/lib/i18n/core";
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

const sourceOf = (archive: { license: string; sources: Array<{ license?: string }> } | null) => tr("Datos: {0}.", [!archive ? "API-Sports" : archive.license === "CC-BY-SA-4.0" ? archive.sources.some((s) => s.license === "CC-BY-4.0") ? tr("Wikipedia (CC BY-SA 4.0), OpenFootball (CC0) y Jingbifen, jingbifen.net (CC BY 4.0)") : archive.sources.some((s) => !s.license) ? tr("Wikipedia (CC BY-SA 4.0) y OpenFootball (CC0)") : tr("Wikipedia (CC BY-SA 4.0)") : archive.license === "CC0-1.0" ? tr("OpenFootball (CC0)") : tr("OpenFootball (CC0) y Jingbifen, jingbifen.net (CC BY 4.0)")]);
const PAST = (last: string | null) => tr("Partidos ya jugados hasta el {0}. No es un pronóstico. +18.", [day(last)]);

export function comparisonCard(data: Analysis, nameA: string, nameB: string): ShareCard {
  return {
    kicker: data.league.name, title: [nameA, nameB], crests: [nameA, nameB], columns: [nameA, nameB],
    rows: ["win", "winDraw", "over25", "btts", "clean"].flatMap((id) => { const m = data.markets.find((x) => x.id === id); return m ? [{ label: tr(m.label), values: [`${m.a.hits} de ${m.a.of}`, `${m.b.hits} de ${m.b.of}`] }] : []; }),
    note: PAST(data.coverage.last), source: sourceOf(data.archive),
  };
}
export function powerCard(data: Analysis): ShareCard {
  return {
    kicker: data.league.name, title: [tr("Power Ranking")], crests: [data.power[0]!.name],
    rows: data.power.slice(0, 6).map((r, i) => ({ label: `${i + 1}. ${r.name}`, values: [r.power.toFixed(1)], bar: r.power })),
    note: tr("Índice propio de DelDeporte, de 0 a 100, que ajusta los resultados según el rival. Hasta el {0}.", [day(data.coverage.last)]), source: sourceOf(data.archive),
  };
}
export function titleCard(data: Analysis): ShareCard {
  const o = data.outlook!, rows = [...o.rows].sort((a, b) => b.title - a.title || b.expected - a.expected).slice(0, 6), top = Math.max(rows[0]!.title, 1);
  return {
    kicker: `${data.league.name} ${o.season}-${String(o.season + 1).slice(2)}`, title: [tr("¿Quién será campeón?")], crests: [rows[0]!.name],
    rows: rows.map((r) => ({ label: r.name, values: [chance(r.title)], bar: (100 * r.title) / top })),
    note: tr("Estimación de nuestro modelo con datos hasta el {0}. No es una garantía ni una recomendación de apuesta.", [day(o.asOf + "T12:00:00Z")]), source: sourceOf(data.archive),
  };
}
export function matchCard(d: MatchCenter): ShareCard {
  const m = d.match, a = d.analysis?.a?.summary, b = d.analysis?.b?.summary;
  const row = (label: string, x: string | number, y: string | number) => ({ label, values: [String(x), String(y)] });
  return {
    kicker: `${m.league.name} · ${kickoffTime(m.kickoff)} (CDMX)`, title: [m.home, m.away], crests: [m.home, m.away], columns: [m.home, m.away],
    rows: a?.sample && b?.sample ? [row(tr("Partidos analizados"), a.sample, b.sample), row(tr("Victorias"), a.wins, b.wins), row(tr("Puntos por partido"), fmt(a.pointsAvg, 2), fmt(b.pointsAvg, 2)), row(tr("Goles a favor"), fmt(a.gfAvg, 2), fmt(b.gfAvg, 2)), row(tr("Goles en contra"), fmt(a.gaAvg, 2), fmt(b.gaAvg, 2))] : [],
    note: d.analysis ? PAST(d.analysis.coverage.last) : tr("Análisis previo del partido en DelDeporte."), source: d.analysis ? sourceOf(d.analysis.archive) : undefined,
  };
}
export function clubCard(d: ClubProfile): ShareCard {
  const s = d.stats!, r = s.recent, t = s.table;
  return {
    kicker: d.league.name, title: [d.name], crests: [d.name],
    rows: [
      { label: tr("Últimos {0}: ganó, empató, perdió", [r.sample]), values: [`${r.wins}-${r.draws}-${r.losses}`] },
      { label: tr("Puntos por partido"), values: [fmt(r.points, 2)] },
      { label: tr("Goles a favor por partido"), values: [fmt(r.gf, 2)] },
      { label: tr("Goles en contra por partido"), values: [fmt(r.ga, 2)] },
      ...(t ? [{ label: tr("Posición calculada"), values: [tr("{0} de {1}", [t.position, t.teams])] }] : []),
      ...(s.power ? [{ label: tr("Power Ranking DelDeporte"), values: [tr("{0} de {1}", [s.power.rank, s.power.of])] }] : []),
    ],
    note: PAST(s.last), source: s.source,
  };
}
export function squadCard(d: ClubProfile): ShareCard {
  const f = d.figures!;
  return {
    kicker: tr("Radiografía de la plantilla"), title: [d.name], crests: [d.name],
    rows: [
      { label: tr("Edad promedio"), values: [tr("{0} años", [fmt(f.age)])] }, { label: tr("Jugadores"), values: [String(f.size)] },
      { label: tr("21 años o menos"), values: [String(f.young)] }, { label: tr("30 años o más"), values: [String(f.veterans)] },
      { label: tr("Nacionalidades"), values: [String(f.nations.length)] }, { label: tr("País con más jugadores"), values: [`${countryName(f.nations[0]!.name)} (${f.nations[0]!.count})`] },
    ],
    note: tr("Plantilla con cambios hasta el {0}.", [day(d.facts.squadDate + "T12:00:00Z")]), source: tr("Datos: Wikidata y Wikipedia (CC BY-SA 4.0)."),
  };
}
export function playerCard(d: PlayerProfile): ShareCard {
  const teams = [...new Set(d.career.filter((x) => !x.national).map((x) => x.team))];
  return {
    kicker: d.clubInfo.name, title: [d.name], number: d.no,
    rows: [
      { label: tr("Posición"), values: [tr(LINE_NAME[d.line])] }, { label: tr("Edad"), values: [tr("{0} años", [d.age])] },
      ...(d.countries[0] ? [{ label: tr("Nacionalidad deportiva"), values: [countryName(d.countries[0])] }] : []),
      ...(d.height ? [{ label: tr("Estatura"), values: [`${(d.height / 100).toFixed(2)} m`] }] : []),
      ...(teams.length ? [{ label: tr("Equipos en su trayectoria"), values: [String(teams.length)] }] : []),
      ...(d.squadAge ? [{ label: tr("Edad promedio de {0}", [d.clubInfo.name]), values: [tr("{0} años", [fmt(d.squadAge)])] }] : []),
    ],
    note: tr("Ficha, trayectoria y noticias en DelDeporte."), source: tr("Datos: Wikidata y Wikipedia (CC BY-SA 4.0)."),
  };
}
export function duelCard(league: string, a: DuelSide, b: DuelSide): ShareCard {
  const row = (label: string, x: number, y: number, d = 2) => ({ label, values: [fmt(x, d), fmt(y, d)] });
  return {
    kicker: tr("{0} · ¿Quién llega mejor?", [league]), title: [a.fan, b.fan], crests: [a.name, b.name], columns: [a.fan, b.fan],
    rows: [row(tr("Partidos analizados"), a.sample, b.sample, 0), row(tr("Puntos por partido"), a.points, b.points), row(tr("Goles a favor"), a.gf, b.gf), row(tr("Goles en contra"), a.ga, b.ga)],
    note: PAST(a.last > b.last ? a.last : b.last), source: tr("Promedios calculados por DelDeporte con sus últimos partidos de liga."),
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
    author: article.author || tr("Redacción DelDeporte"),
    date: new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short", year: "numeric", timeZone: "America/Mexico_City" }).format(new Date(article.published_at)),
  };
}
