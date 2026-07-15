import { createFileRoute } from "@tanstack/react-router";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store, must-revalidate",
};

type Replacer = string | ((substring: string, ...args: any[]) => string);
const PHRASE_MAP: Array<[RegExp, Replacer]> = [
  [/\bAttempt blocked\b/gi, "Tiro bloqueado"],
  [/\bAttempt saved\b/gi, "Tiro atajado"],
  [/\bAttempt missed\b/gi, "Tiro fallado"],
  [/\bDelay in match\b/gi, "Pausa en el juego"],
  [/\bDelay over\b/gi, "Se reanuda el juego"],
  [/\bSecond Half begins\b/gi, "Comienza el segundo tiempo"],
  [/\bFirst Half begins\b/gi, "Comienza el primer tiempo"],
  [/\bFirst Half ends\b/gi, "Final del primer tiempo"],
  [/\bSecond Half ends\b/gi, "Final del segundo tiempo"],
  [/\bMatch ends\b/gi, "Termina el partido"],
  [/\bLineups are announced\b/gi, "Alineaciones confirmadas"],
  [/\bSubstitution\b/gi, "Sustitución"],
  [/\bcomes on for\b/gi, "ingresa por"],
  [/\breplaces\b/gi, "reemplaza a"],
  [/\bYellow Card\b/gi, "Tarjeta amarilla"],
  [/\bRed Card\b/gi, "Tarjeta roja"],
  [/\bSecond yellow card\b/gi, "Segunda amarilla"],
  [/\bis shown the yellow card\b/gi, "recibe tarjeta amarilla"],
  [/\bis shown the red card\b/gi, "recibe tarjeta roja"],
  [/\bfor a bad foul\b/gi, "por falta"],
  [/\bfor a foul\b/gi, "por falta"],
  [/\bfor unsporting behaviour\b/gi, "por conducta antideportiva"],
  [/\bGoal!\s*/gi, "¡Gol! "],
  [/\bOwn Goal\b/gi, "Autogol"],
  [/\bPenalty\b/gi, "Penal"],
  [/\bpenalty conceded\b/gi, "penal concedido"],
  [/\bpenalty saved\b/gi, "penal atajado"],
  [/\bpenalty missed\b/gi, "penal fallado"],
  [/\bCorner\b/gi, "Córner"],
  [/\bOffside\b/gi, "Fuera de juego"],
  [/\bFoul by\b/gi, "Falta de"],
  [/\bHand ball by\b/gi, "Mano de"],
  [/\bHand ball\b/gi, "Mano"],
  [/\bassisted by\b/gi, "asistencia de"],
  [/\bfollowing a corner\b/gi, "tras un córner"],
  [/\bfollowing a set piece situation\b/gi, "tras una jugada de balón parado"],
  [/\bwith a header\b/gi, "de cabeza"],
  [/\bwith a left footed shot\b/gi, "con la izquierda"],
  [/\bwith a right footed shot\b/gi, "con la derecha"],
  [/\bfrom the left\b/gi, "por la izquierda"],
  [/\bfrom the right\b/gi, "por la derecha"],
  [/\bfrom the (centre|center)\b/gi, "por el centro"],
  [/\bclose range\b/gi, "corta distancia"],
  [/\bvery close range\b/gi, "muy corta distancia"],
  [/\boutside the box\b/gi, "fuera del área"],
  [/\binside the box\b/gi, "dentro del área"],
  [/\bcentre of the box\b/gi, "centro del área"],
  [/\bis blocked\b/gi, "es bloqueado"],
  [/\bis high and wide to the left\b/gi, "se va alto y por la izquierda"],
  [/\bis high and wide to the right\b/gi, "se va alto y por la derecha"],
  [/\bgoes high and wide\b/gi, "se va alto y desviado"],
  [/\btries a through ball\b/gi, "intenta un pase filtrado"],
  [/\bsaved by\b/gi, "atajado por"],
  [/\bGoal kick\b/gi, "Saque de meta"],
  [/\bThrow-?in\b/gi, "Saque de banda"],
  [/\bFree Kick\b/gi, "Tiro libre"],
  [/\bFoul\b/gi, "Falta"],
  [/\bgoal\b/gi, "gol"],
];

function translate(text: string): string {
  if (!text) return text;
  let out = text;
  for (const [re, rep] of PHRASE_MAP) {
    out = out.replace(re, rep as string);
  }
  return out;
}

const TYPE_MAP: Record<string, string> = {
  Goal: "Gol",
  "Yellow Card": "Amarilla",
  "Red Card": "Roja",
  Substitution: "Sustitución",
  "Penalty - Scored": "Penal anotado",
  "Penalty - Saved": "Penal atajado",
  "Penalty - Missed": "Penal fallado",
  "Own Goal": "Autogol",
  Foul: "Falta",
  Corner: "Córner",
  Offside: "Fuera de juego",
};

export const Route = createFileRoute("/api/public/live/football-events")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const eventId = url.searchParams.get("eventId");
        const league = url.searchParams.get("league");
        if (!eventId || !league) {
          return new Response(JSON.stringify({ error: "eventId & league required" }), {
            status: 400,
            headers: { "content-type": "application/json", ...CORS },
          });
        }

        try {
          const res = await fetch(
            `https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/summary?event=${eventId}&lang=es&region=es`,
            { headers: { "user-agent": "DelDeporte/1.0", "Accept-Language": "es-ES,es;q=0.9" } },
          );
          if (!res.ok) throw new Error(`ESPN ${res.status}`);
          const json = (await res.json()) as any;

          const raw: any[] = json.commentary ?? json.keyEvents ?? [];
          const events = raw
            .map((c: any) => {
              const rawType = c.type?.text ?? c.play?.type?.text ?? "Jugada";
              const rawText = c.text ?? c.play?.text ?? "";
              return {
                minute: c.time?.displayValue ?? "",
                type: TYPE_MAP[rawType] ?? translate(rawType),
                text: translate(rawText),
                team: c.team?.displayName ?? c.play?.team?.displayName ?? "",
                isGoal: Boolean(c.scoringPlay ?? c.play?.scoringPlay),
              };
            })
            .filter((e: any) => e.text);

          events.reverse();

          // Lineups + formations
          const rosters: any[] = json.rosters ?? [];
          const lineups = rosters.map((r: any) => {
            const players = (r.roster ?? []).map((p: any) => ({
              name: p.athlete?.displayName ?? p.athlete?.shortName ?? "",
              shortName: p.athlete?.shortName ?? p.athlete?.lastName ?? "",
              number: p.jersey ?? "",
              position: p.position?.abbreviation ?? p.position?.name ?? "",
              starter: Boolean(p.starter),
              formationPlace: p.formationPlace ?? null,
            }));
            return {
              team: r.team?.displayName ?? "",
              abbr: r.team?.abbreviation ?? "",
              homeAway: r.homeAway ?? "",
              formation: r.formation ?? "",
              starters: players.filter((p: any) => p.starter),
              bench: players.filter((p: any) => !p.starter),
            };
          });

          // Latest event team for "possession" hint in the animated pitch
          const lastEvent = raw[raw.length - 1];
          const lastTeam = lastEvent?.team?.displayName ?? lastEvent?.play?.team?.displayName ?? null;

          return new Response(
            JSON.stringify({ events, lineups, lastTeam, updatedAt: new Date().toISOString() }),
            { headers: { "content-type": "application/json", ...CORS } },
          );
        } catch (err) {
          console.error("[live/football-events] failed", err);
          return new Response(JSON.stringify({ events: [], lineups: [], lastTeam: null, error: String(err) }), {
            status: 200,
            headers: { "content-type": "application/json", ...CORS },
          });
        }
      },
    },
  },
});
