const FLAG_MAP: Record<string, string> = {
  GREEN: "verde",
  YELLOW: "amarilla",
  RED: "roja",
  BLUE: "azul",
  CHEQUERED: "cuadros",
  CLEAR: "todo claro",
  "DOUBLE YELLOW": "amarilla doble",
};

type Replacer = string | ((substring: string, ...args: any[]) => string);
const PHRASES: Array<[RegExp, Replacer]> = [
  [/\bSAFETY CAR DEPLOYED\b/gi, "Safety Car en pista"],
  [/\bSAFETY CAR IN THIS LAP\b/gi, "Safety Car se retira esta vuelta"],
  [/\bVIRTUAL SAFETY CAR DEPLOYED\b/gi, "Virtual Safety Car en pista"],
  [/\bVIRTUAL SAFETY CAR ENDING\b/gi, "Termina el Virtual Safety Car"],
  [/\bDRS ENABLED\b/gi, "DRS habilitado"],
  [/\bDRS DISABLED\b/gi, "DRS deshabilitado"],
  [/\bPIT EXIT (OPEN|CLOSED)\b/gi, (_: string, w: string) => `Salida de pits ${w === "OPEN" ? "abierta" : "cerrada"}`],
  [/\bSESSION (STARTED|RESUMED|STOPPED|SUSPENDED|FINISHED|ENDED)\b/gi, (_: string, w: string) => {
    const m: Record<string, string> = { STARTED: "iniciada", RESUMED: "reanudada", STOPPED: "detenida", SUSPENDED: "suspendida", FINISHED: "finalizada", ENDED: "finalizada" };
    return `Sesión ${m[w] ?? w.toLowerCase()}`;
  }],
  [/\bGREEN FLAG\b/gi, "Bandera verde"],
  [/\bYELLOW FLAG\b/gi, "Bandera amarilla"],
  [/\bRED FLAG\b/gi, "Bandera roja"],
  [/\bDOUBLE YELLOW\b/gi, "Doble amarilla"],
  [/\bCHEQUERED FLAG\b/gi, "Bandera a cuadros"],
  [/\bINCIDENT INVOLVING\b/gi, "Incidente con"],
  [/\bCAR (\d+)\b/gi, "Auto $1"],
  [/\bLAP (\d+)\b/gi, "Vuelta $1"],
  [/\bUNDER INVESTIGATION\b/gi, "bajo investigación"],
  [/\bTRACK LIMITS\b/gi, "límites de pista"],
  [/\bNOTED\b/gi, "anotado"],
  [/\bTIME PENALTY\b/gi, "penalización de tiempo"],
  [/\bSTOP\/GO PENALTY\b/gi, "stop&go"],
  [/\bWARNING\b/gi, "advertencia"],
  [/\bIN PIT LANE\b/gi, "en la calle de boxes"],
  [/\bPIT LANE\b/gi, "calle de boxes"],
  [/\bRESTART\b/gi, "relanzamiento"],
];

function translateRC(text: string): string {
  if (!text) return text;
  let out = String(text);
  for (const [re, rep] of PHRASES) out = out.replace(re, rep as any);
  return out;
}

import { createFileRoute } from "@tanstack/react-router";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "public, max-age=15",
};

async function j<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { headers: { "user-agent": "DelDeporte/1.0" } });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

export const Route = createFileRoute("/api/public/live/f1")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async () => {
        try {
          const sessions = await j<any[]>(
            "https://api.openf1.org/v1/sessions?session_key=latest",
          );
          const session = sessions?.[0];
          if (!session) {
            return new Response(JSON.stringify({ session: null, drivers: [], radio: [] }), {
              headers: { "content-type": "application/json", ...CORS },
            });
          }
          const sk = session.session_key;
          const [drivers, positions, raceControl] = await Promise.all([
            j<any[]>(`https://api.openf1.org/v1/drivers?session_key=${sk}`),
            j<any[]>(`https://api.openf1.org/v1/position?session_key=${sk}`),
            j<any[]>(`https://api.openf1.org/v1/race_control?session_key=${sk}`),
          ]);

          // latest position per driver
          const latestPos = new Map<number, any>();
          for (const p of positions ?? []) {
            const prev = latestPos.get(p.driver_number);
            if (!prev || new Date(p.date) > new Date(prev.date)) latestPos.set(p.driver_number, p);
          }

          const standings = (drivers ?? [])
            .map((d) => {
              const pos = latestPos.get(d.driver_number)?.position;
              return {
                position: pos ?? 99,
                driver_number: d.driver_number,
                name: d.broadcast_name ?? d.full_name ?? `#${d.driver_number}`,
                acronym: d.name_acronym ?? "",
                team: d.team_name ?? "",
                teamColor: d.team_colour ? `#${d.team_colour}` : "#888",
              };
            })
            .sort((a, b) => a.position - b.position);

          const now = Date.now();
          const start = new Date(session.date_start).getTime();
          const end = new Date(session.date_end).getTime();
          const isLive = now >= start && now <= end && !session.is_cancelled;

          // race control = minute-by-minute (flags, messages, incidents)
          const events = (raceControl ?? [])
            .slice(-40)
            .reverse()
            .map((r) => ({
              date: r.date,
              category: r.category,
              flag: r.flag ? FLAG_MAP[String(r.flag).toUpperCase()] ?? r.flag : null,
              message: translateRC(r.message),
              lap: r.lap_number,
            }));

          return new Response(
            JSON.stringify({
              session: {
                name: session.session_name,
                type: session.session_type,
                location: session.location,
                country: session.country_name,
                circuit: session.circuit_short_name,
                start: session.date_start,
                end: session.date_end,
                isLive,
              },
              standings: standings.slice(0, 20),
              events,
              updatedAt: new Date().toISOString(),
            }),
            { headers: { "content-type": "application/json", ...CORS } },
          );
        } catch (err) {
          console.error("[live/f1] failed", err);
          return new Response(
            JSON.stringify({ session: null, standings: [], events: [], error: String(err) }),
            { headers: { "content-type": "application/json", ...CORS } },
          );
        }
      },
    },
  },
});
