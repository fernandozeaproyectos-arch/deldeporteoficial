import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { supabase } from "@/integrations/supabase/client";
import { LeagueAnalytics } from "@/components/analytics/AnalyticsLink";
import { shortTeamName } from "@/lib/team-names";
import { LEAGUE_ORDER as ORDER, LEAGUE_NAMES as NAMES, fixtureLeague, leagueLogo } from "@/lib/football-leagues";

type Row = {
  group: string | null; rank: number; team: string; logo: string | null;
  played: number; win: number; draw: number; lose: number; gf: number; ga: number; gd: number; points: number;
};
type Standing = { league_id: number; league_name: string; league_logo: string | null; season: number; rows: Row[]; updated_at: string };

const standingsQuery = queryOptions({
  queryKey: ["standings"],
  queryFn: async () => {
    const { data, error } = await supabase.from("football_standings").select("league_id,league_name,league_logo,season,rows,updated_at");
    if (error) throw new Error(error.message);
    return ((data ?? []) as unknown as Standing[]).sort((a, b) => ORDER.indexOf(a.league_id) - ORDER.indexOf(b.league_id));
  },
  staleTime: 5 * 60_000,
});

export const Route = createFileRoute("/posiciones")({
  loader: ({ context }) => context.queryClient.ensureQueryData(standingsQuery).catch(() => null),
  head: () => {
    const url = "https://deldeporte.com/posiciones";
    return {
      meta: [
        { title: "Tablas de posiciones: Liga MX, LaLiga, Premier y Champions | DelDeporte.com" },
        { name: "description", content: "Tablas de posiciones actualizadas de Liga MX, LaLiga, Premier League y Champions League." },
        { property: "og:title", content: "Tablas de posiciones — DelDeporte.com" },
        { property: "og:description", content: "Clasificación actualizada de las principales ligas." },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: StandingsPage,
});

// Celdas de la tabla: en móvil G-E-P y GF:GC se agrupan para que quepa todo sin deslizar.
const CELL = "px-1 py-2 sm:px-2";
const EDGE = "px-1.5 py-2 sm:px-3";
const WIDE = `${CELL} hidden sm:table-cell`;
const NARROW = `${CELL} sm:hidden`;

function fmt(iso: string) {
  return new Intl.DateTimeFormat("es-MX", {
    weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit",
    timeZone: "America/Mexico_City",
  }).format(new Date(iso));
}

function StandingsPage() {
  const { data: all } = useSuspenseQuery(standingsQuery);
  const [sel, setSel] = useState<number | null>(262);
  const data = all.filter((s) => (sel === null ? s.league_id === ORDER[0] : s.league_id === sel));
  const box = (active: boolean) =>
    `flex flex-col items-center justify-center gap-2 rounded-xl border p-3 text-center text-xs font-semibold transition-colors ${active ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/60"}`;
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="font-display text-4xl md:text-5xl border-b-2 border-primary pb-3">Tablas de posiciones</h1>
        <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {ORDER.map((id) => (
            <button key={id} type="button" onClick={() => setSel(id)} className={box(sel === id)} aria-pressed={sel === id}>
              <img src={leagueLogo(id)} alt={`Logo ${NAMES[id]}`} className="h-10 w-10 object-contain" loading="lazy" />
              {NAMES[id]}
            </button>
          ))}
        </div>
        {data.length === 0 && <p className="mt-6 text-muted-foreground">Las tablas se están cargando. Vuelve en unos minutos.</p>}
        {data.map((s) => {
          const groups = [...new Set(s.rows.map((r) => r.group ?? ""))];
          const teams = s.rows.map((r) => r.team);
          return (
            <section key={s.league_id} className="mt-10">
              <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border pb-2">
                <h2 className="flex items-center gap-2 font-display text-2xl">
                  <img src={leagueLogo(s.league_id)} alt="" className="h-7 w-7 object-contain" loading="lazy" />
                  {NAMES[s.league_id] ?? s.league_name}
                </h2>
                <p className="text-xs text-muted-foreground">Última actualización: {fmt(s.updated_at)} (hora del centro de México)</p>
              </div>
              <LeagueAnalytics league={fixtureLeague(s.league_id)} />
              {groups.map((g) => (
                <div key={g} className="mt-3 rounded-xl border border-border bg-card max-[359px]:-mx-4 max-[359px]:rounded-none max-[359px]:border-x-0">
                  {groups.length > 1 && g && <p className="px-3 pt-3 text-sm font-semibold">{g}</p>}
                  <table className="w-full text-xs tabular-nums sm:text-sm">
                    <thead className="text-[11px] uppercase text-muted-foreground sm:text-xs">
                      <tr>
                        <th scope="col" className={`${EDGE} text-left`}><abbr title="Posición" className="no-underline">#</abbr></th>
                        <th scope="col" className={`${CELL} text-left sm:px-3`}>Equipo</th>
                        <th scope="col" className={CELL}><abbr title="Partidos jugados" className="no-underline">PJ</abbr></th>
                        <th scope="col" className={WIDE}><abbr title="Ganados" className="no-underline">G</abbr></th>
                        <th scope="col" className={WIDE}><abbr title="Empatados" className="no-underline">E</abbr></th>
                        <th scope="col" className={WIDE}><abbr title="Perdidos" className="no-underline">P</abbr></th>
                        <th scope="col" className={NARROW}><abbr title="Ganados, empatados y perdidos" className="no-underline">G-E-P</abbr></th>
                        <th scope="col" className={WIDE}><abbr title="Goles a favor" className="no-underline">GF</abbr></th>
                        <th scope="col" className={WIDE}><abbr title="Goles en contra" className="no-underline">GC</abbr></th>
                        <th scope="col" className={NARROW}><abbr title="Goles a favor y en contra" className="no-underline">GF:GC</abbr></th>
                        <th scope="col" className={CELL}><abbr title="Diferencia de goles" className="no-underline">DG</abbr></th>
                        <th scope="col" className={`${EDGE} text-foreground`}><abbr title="Puntos" className="no-underline">Pts</abbr></th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.rows.filter((r) => (r.group ?? "") === g).map((r) => { const short = shortTeamName(r.team, teams); return (
                        <tr key={`${g}-${r.rank}-${r.team}`} className="border-t border-border text-center">
                          <td className={`${EDGE} text-left`}>{r.rank}</td>
                          <th scope="row" className={`${CELL} w-full text-left font-normal sm:px-3`}>
                            <span className="flex items-center gap-1.5 sm:gap-2">
                              {r.logo && <img src={r.logo} alt="" className="h-5 w-5 shrink-0 object-contain" loading="lazy" />}
                              <span className="min-w-0 text-[13px] leading-tight wrap-anywhere sm:text-sm sm:whitespace-nowrap">
                                {short === r.team ? r.team : (
                                  <>
                                    <span className="sm:hidden" aria-hidden="true" title={r.team}>{short}</span>
                                    <span className="sr-only sm:not-sr-only">{r.team}</span>
                                  </>
                                )}
                              </span>
                            </span>
                          </th>
                          <td className={CELL}>{r.played}</td>
                          <td className={WIDE}>{r.win}</td><td className={WIDE}>{r.draw}</td><td className={WIDE}>{r.lose}</td>
                          <td className={`${NARROW} whitespace-nowrap`}>{r.win}-{r.draw}-{r.lose}</td>
                          <td className={WIDE}>{r.gf}</td><td className={WIDE}>{r.ga}</td>
                          <td className={`${NARROW} whitespace-nowrap`}>{r.gf}:{r.ga}</td>
                          <td className={`${CELL} whitespace-nowrap`}>{r.gd}</td>
                          <td className={`${EDGE} text-sm font-bold`}>{r.points}</td>
                        </tr>
                      ); })}
                    </tbody>
                  </table>
                </div>
              ))}
            </section>
          );
        })}
      </div>
      <SiteFooter />
    </div>
  );
}
