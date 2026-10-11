import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { supabase } from "@/integrations/supabase/client";

type Row = {
  group: string | null; rank: number; team: string; logo: string | null;
  played: number; win: number; draw: number; lose: number; gf: number; ga: number; gd: number; points: number;
};
type Standing = { league_id: number; league_name: string; league_logo: string | null; season: number; rows: Row[]; updated_at: string };

const ORDER = [262, 140, 39, 2, 3, 135, 78, 61, 253, 128, 71, 242];
const NAMES: Record<number, string> = { 262: "Liga MX", 140: "LaLiga", 39: "Premier League", 2: "Champions League", 3: "Europa League", 135: "Serie A", 78: "Bundesliga", 61: "Ligue 1", 253: "MLS", 128: "Liga Profesional Argentina", 71: "Brasileirão", 242: "Primera A (Colombia)" };

const ESPN_LOGO: Record<number, number> = { 262: 22, 140: 15, 39: 23, 2: 2, 3: 2310, 135: 12, 78: 10, 61: 9, 253: 19, 128: 1, 71: 85, 242: 1543 };
const leagueLogo = (id: number) => `https://a.espncdn.com/i/leaguelogos/soccer/500/${ESPN_LOGO[id]}.png`;

const standingsQuery = queryOptions({
  queryKey: ["standings"],
  queryFn: async () => {
    const { data, error } = await supabase.from("football_standings").select("*");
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

function fmt(iso: string) {
  return new Intl.DateTimeFormat("es-MX", {
    weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit",
    timeZone: "America/Mexico_City",
  }).format(new Date(iso));
}

function StandingsPage() {
  const { data: all } = useSuspenseQuery(standingsQuery);
  const [sel, setSel] = useState<number | null>(null);
  const data = all.filter((s) => (sel === null ? PRIORITY.includes(s.league_id) : s.league_id === sel));
  const box = (active: boolean) =>
    `flex flex-col items-center justify-center gap-2 rounded-xl border p-3 text-center text-xs font-semibold transition-colors ${active ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/60"}`;
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="font-display text-4xl md:text-5xl border-b-2 border-primary pb-3">Tablas de posiciones</h1>
        <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          <button type="button" onClick={() => setSel(null)} className={box(sel === null)} aria-pressed={sel === null}>
            <span className="flex h-10 items-center font-display text-lg text-primary">TOP 4</span>
            Principales
          </button>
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
          return (
            <section key={s.league_id} className="mt-10">
              <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border pb-2">
                <h2 className="flex items-center gap-2 font-display text-2xl">
                  <img src={leagueLogo(s.league_id)} alt="" className="h-7 w-7 object-contain" loading="lazy" />
                  {NAMES[s.league_id] ?? s.league_name}
                </h2>
                <p className="text-xs text-muted-foreground">Última actualización: {fmt(s.updated_at)} (hora del centro de México)</p>
              </div>
              {groups.map((g) => (
                <div key={g} className="mt-3 overflow-x-auto rounded-xl border border-border bg-card">
                  {groups.length > 1 && g && <p className="px-3 pt-3 text-sm font-semibold">{g}</p>}
                  <table className="w-full text-sm">
                    <thead className="text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-left">#</th><th className="px-3 py-2 text-left">Equipo</th>
                        <th className="px-2 py-2">PJ</th><th className="px-2 py-2">G</th><th className="px-2 py-2">E</th>
                        <th className="px-2 py-2">P</th><th className="px-2 py-2">GF</th><th className="px-2 py-2">GC</th>
                        <th className="px-2 py-2">DG</th><th className="px-3 py-2">Pts</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.rows.filter((r) => (r.group ?? "") === g).map((r) => (
                        <tr key={`${g}-${r.rank}-${r.team}`} className="border-t border-border text-center">
                          <td className="px-3 py-2 text-left">{r.rank}</td>
                          <td className="px-3 py-2 text-left">
                            <span className="flex items-center gap-2">
                              {r.logo && <img src={r.logo} alt="" className="h-5 w-5 object-contain" loading="lazy" />}
                              <span className="whitespace-nowrap">{r.team}</span>
                            </span>
                          </td>
                          <td className="px-2 py-2">{r.played}</td><td className="px-2 py-2">{r.win}</td>
                          <td className="px-2 py-2">{r.draw}</td><td className="px-2 py-2">{r.lose}</td>
                          <td className="px-2 py-2">{r.gf}</td><td className="px-2 py-2">{r.ga}</td>
                          <td className="px-2 py-2">{r.gd}</td><td className="px-3 py-2 font-bold">{r.points}</td>
                        </tr>
                      ))}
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
