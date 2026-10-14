import { createFileRoute } from "@tanstack/react-router";
import { LIVE_STATUSES } from "@/lib/football";
import { colorFor } from "@/lib/chat-helpers";
import { casualTeam, informal, MATCH_DEBATES, NEWS_DEBATES, mentionedPlayer, pickChat, standingFacts } from "@/lib/chat-ambient-language";

/**
 * chat-ambient: participantes de ambientación del chat (sin IA).
 * Cron cada 2 min. Comenta partidos en vivo y notas recientes con frases
 * propias, con debate entre participantes. Más actividad si juega un equipo estelar.
 */

const ALIASES = [
  "elTuca_10", "Rodri MX", "chivahermano", "AguilaDeCoapa", "merengue_cdmx", "culé_de_corazón",
  "Paco Ramírez", "lafiera22", "DaniGol", "elprofe_futbolero", "Majo 💚", "elchaparro",
  "tacticoFan", "Luisillo", "PumaDeCU", "Rayado87", "la_reina_del_balon", "GerryTDF",
  "SantiVZ", "doña_pelota", "Memo Ochoa fan", "ElGüero", "Karla_F1", "verstappenmx",
  "NBA_nerd", "chuy.tigre", "Ale Barça", "Vini_mx", "polloRM", "Fer Zamora",
];
const STAR_RX = /am[eé]rica|chivas|guadalajara|real madrid|barcelona|bar[cç]a|champions/i;

const pick = pickChat;

function fill(t: string, v: Record<string, string>) {
  return informal(t.replace(/\{(\w)\}/g, (_, k) => v[k] ?? ""));
}

export const Route = createFileRoute("/api/public/hooks/chat-ambient")({
  server: {
    handlers: {
      GET: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const [{ data: fx }, { data: arts }, { data: tables }] = await Promise.all([
          supabaseAdmin
            .from("football_fixtures")
            .select("home_team_name, away_team_name, home_score, away_score, league_name")
            .in("status_short", LIVE_STATUSES)
            .limit(10),
          supabaseAdmin
            .from("articles")
            .select("title")
            .eq("status", "published")
            .order("published_at", { ascending: false })
            .limit(8),
          supabaseAdmin.from("football_standings").select("rows, updated_at").in("league_id", [262, 140, 39, 2]),
        ]);
        const facts = standingFacts(tables ?? []);
        const live = (fx ?? []) as any[];
        const star = live.filter((f) => STAR_RX.test(`${f.home_team_name} ${f.away_team_name} ${f.league_name}`));
        const pool = star.length ? star : live;
        const threads = star.length ? 3 : live.length ? 2 : Math.random() < 0.5 ? 1 : 0;

        const rows: any[] = [];
        const used = new Set<string>();
        const author = () => {
          let a = pick(ALIASES) ?? "DaniGol";
          while (used.has(a) && used.size < ALIASES.length) a = pick(ALIASES) ?? "DaniGol";
          used.add(a);
          return { author_name: a, author_color: colorFor(a) };
        };
        for (let i = 0; i < threads; i++) {
          const useMatch = pool.length && Math.random() < 0.75;
          let open: string, reply: string, team: string | null = null;
          if (useMatch) {
            const f = pick(pool);
            if (!f) continue;
            team = Math.random() < 0.5 ? f.home_team_name : f.away_team_name;
            const v = { T: casualTeam(team ?? ""), H: casualTeam(f.home_team_name), A: casualTeam(f.away_team_name), S: `${f.home_score ?? 0}-${f.away_score ?? 0}` };
            const pair = pick(MATCH_DEBATES);
            if (!pair) continue;
            open = fill(pair[0], v);
            reply = fill(pair[1], v);
          } else {
            const a = pick((arts ?? []).slice(0, 5));
            const title = a?.title ?? "";
            const relevantFacts = facts.filter((fact) => {
              const short = casualTeam(fact.team, () => 0);
              return `${title} ${live.map((f) => `${f.home_team_name} ${f.away_team_name}`).join(" ")}`.toLowerCase().includes(short.toLowerCase());
            });
            const fact = pick(relevantFacts.length ? relevantFacts : facts);
            const player = mentionedPlayer(title);
            if (player && Math.random() < 0.2) {
              open = informal(`${player}!!!!!`);
              reply = informal("jajaja ya salió el fan, yo tengo otro favorito");
            } else if (fact && Math.random() < 0.35) {
              const name = casualTeam(fact.team);
              open = informal(fact.rank === 1
                ? `${name} va primero en la tabla!! ${fact.points} puntos, yo los banco`
                : `${name} va en el puesto ${fact.rank} con ${fact.points} puntos... yo les tengo fe`);
              reply = informal("sí pero una cosa es la tabla y otra lo que cada quien espera del equipo");
            } else {
              if (!a) continue;
              const pair = pick(NEWS_DEBATES);
              if (!pair) continue;
              const v = { N: title.replace(/FC Barcelona/gi, "Barca").replace(/Atl[eé]tico(?: de)? Madrid/gi, "Atleti").replace(/Los Angeles FC/gi, "LA").slice(0, 150) };
              open = fill(pair[0], v);
              reply = fill(pair[1], v);
            }
          }
          rows.push({ open, reply, team });
        }

        let inserted = 0;
        for (const r of rows) {
          const { data: first } = await supabaseAdmin
            .from("chat_messages")
            .insert({ author_type: "bot", ...author(), team: r.team, content: r.open } as never)
            .select("id")
            .single();
          inserted++;
          if (first && Math.random() < 0.9) {
            await supabaseAdmin
              .from("chat_messages")
              .insert({ author_type: "bot", ...author(), content: r.reply, reply_to: (first as any).id } as never);
            inserted++;
          }
        }
        return Response.json({ ok: true, live: live.length, star: star.length, inserted });
      },
    },
  },
});
