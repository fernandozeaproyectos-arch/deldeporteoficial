/**
 * Estado deportivo real (ESPN, sin API key) para alimentar el "Tema del momento"
 * del chat. Nunca inventa eventos: si no hay nada en vivo, devuelve el próximo.
 */

export interface SportEvent {
  id: string;
  sport: string;
  leagueName: string;
  title: string;
  detail: string;
  state: "in" | "pre" | "post";
  date: string;
}

const SOURCES: Array<{ sport: string; path: string; label: string }> = [
  { sport: "futbol", path: "soccer/esp.1", label: "LaLiga" },
  { sport: "futbol", path: "soccer/eng.1", label: "Premier League" },
  { sport: "futbol", path: "soccer/ita.1", label: "Serie A" },
  { sport: "futbol", path: "soccer/ger.1", label: "Bundesliga" },
  { sport: "futbol", path: "soccer/mex.1", label: "Liga MX" },
  { sport: "futbol", path: "soccer/uefa.champions", label: "Champions League" },
  { sport: "futbol", path: "soccer/conmebol.libertadores", label: "Libertadores" },
  { sport: "f1", path: "racing/f1", label: "Fórmula 1" },
  { sport: "nba", path: "basketball/nba", label: "NBA" },
  { sport: "nfl", path: "football/nfl", label: "NFL" },
  { sport: "beisbol", path: "baseball/mlb", label: "MLB" },
  { sport: "tenis", path: "tennis/atp", label: "ATP" },
];

function ymd(d: Date) {
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
}

async function fetchSource(src: (typeof SOURCES)[number]): Promise<SportEvent[]> {
  try {
    const now = new Date();
    const dates = `${ymd(new Date(now.getTime() - 864e5))}-${ymd(new Date(now.getTime() + 864e5))}`;
    const url = `https://site.api.espn.com/apis/site/v2/sports/${src.path}/scoreboard?lang=es&region=es&dates=${dates}`;
    const res = await fetch(url, { headers: { "user-agent": "DelDeporte/1.0" } });
    if (!res.ok) return [];
    const json = (await res.json()) as any;
    const leagueName = json.leagues?.[0]?.name ?? src.label;
    const events: any[] = json.events ?? [];
    return events.map((e) => {
      const comp = e.competitions?.[0];
      const status = comp?.status?.type ?? e.status?.type;
      const competitors: any[] = comp?.competitors ?? [];
      const home = competitors.find((c) => c.homeAway === "home") ?? competitors[0];
      const away = competitors.find((c) => c.homeAway === "away") ?? competitors[1];
      const state = (status?.state ?? "pre") as "in" | "pre" | "post";
      const names =
        home && away
          ? `${home.team?.displayName ?? home.team?.name ?? "—"} vs ${away.team?.displayName ?? away.team?.name ?? "—"}`
          : (e.shortName ?? e.name ?? leagueName);
      const score =
        home?.score !== undefined && away?.score !== undefined && state !== "pre"
          ? `${home.score}-${away.score}`
          : "";
      return {
        id: String(e.id),
        sport: src.sport,
        leagueName,
        title: score ? `${names} (${score})` : names,
        detail: status?.shortDetail ?? "",
        state,
        date: e.date ?? new Date().toISOString(),
      } satisfies SportEvent;
    });
  } catch {
    return [];
  }
}

export interface LiveSnapshot {
  live: SportEvent[];
  next: SportEvent | null;
  topic: { title: string; subtitle: string; live: boolean };
}

/** Snapshot real de lo que está pasando ahora mismo en el deporte. */
export async function getLiveSnapshot(): Promise<LiveSnapshot> {
  const all = (await Promise.all(SOURCES.map(fetchSource))).flat();
  const now = Date.now();
  const live = all
    .filter((e) => e.state === "in")
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 6);
  const next =
    all
      .filter((e) => e.state === "pre" && new Date(e.date).getTime() > now)
      .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;

  let topic: LiveSnapshot["topic"];
  if (live.length > 0) {
    const main = live[0]!;
    topic = {
      title: `${main.title} · ${main.leagueName}`,
      subtitle:
        live.length > 1
          ? `${main.detail || "En juego"} · y ${live.length - 1} evento(s) más en vivo`
          : main.detail || "En juego ahora mismo",
      live: true,
    };
  } else if (next) {
    const hora = new Date(next.date).toLocaleTimeString("es-MX", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "America/Mexico_City",
    });
    topic = {
      title: `Sin eventos en vivo ahora — próximo: ${next.title}`,
      subtitle: `${next.leagueName} · hoy a las ${hora} (CDMX)`,
      live: false,
    };
  } else {
    topic = {
      title: "Sin eventos en vivo ahora mismo",
      subtitle: "Cuando arranque el próximo partido lo verás aquí",
      live: false,
    };
  }
  return { live, next, topic };
}
