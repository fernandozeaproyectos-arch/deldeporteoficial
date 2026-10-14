import { createFileRoute } from "@tanstack/react-router";
import { LIVE_STATUSES, FINISHED_STATUSES } from "@/lib/football";
import { colorFor } from "@/lib/chat-helpers";
import { casualTeam, informal, MATCH_DEBATES, NEWS_DEBATES, mentionedPlayer, pickChat, standingFacts, CHAT_ALIASES, chatPriority, scoreReaction, teamChant, type ScoreSnapshot } from "@/lib/chat-ambient-language";

/**
 * chat-ambient: participantes de ambientación del chat (sin IA).
 * Cron cada 2 min. Comenta partidos en vivo y notas recientes con frases
 * propias, con debate entre participantes. Más actividad si juega un equipo estelar.
 */

const ALIASES = CHAT_ALIASES;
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
        const now = Date.now();
        const [{ data: fx }, { data: arts }, { data: tables }, { data: last }] = await Promise.all([
          supabaseAdmin
            .from("football_fixtures")
            .select("fixture_id, home_team_name, away_team_name, home_score, away_score, league_name, league_id, status_short, kickoff_at, updated_at")
            .gte("kickoff_at", new Date(now - 24 * 60 * 60_000).toISOString())
            .lte("kickoff_at", new Date(now + 48 * 60 * 60_000).toISOString())
            .order("kickoff_at", { ascending: true })
            .limit(150),
          supabaseAdmin
            .from("articles")
            .select("title")
            .eq("status", "published")
            .order("published_at", { ascending: false })
            .limit(30),
          supabaseAdmin.from("football_standings").select("rows, updated_at").in("league_id", [262, 140, 39, 2]),
          supabaseAdmin.from("chat_messages").select("media, created_at").eq("author_type", "bot").contains("media", { type: "ambient_context" }).order("created_at", { ascending: false }).limit(1).maybeSingle(),
        ]);
        const facts = standingFacts(tables ?? []);
        const fixtures = (fx ?? []).sort((a, b) => chatPriority(`${b.home_team_name} ${b.away_team_name} ${b.league_name}`, b.league_id) - chatPriority(`${a.home_team_name} ${a.away_team_name} ${a.league_name}`, a.league_id));
        const live = fixtures.filter((f) => LIVE_STATUSES.includes(f.status_short) && now - Date.parse(f.updated_at) < 20 * 60_000);
        const finished = fixtures.filter((f) => FINISHED_STATUSES.includes(f.status_short) && f.home_score !== null && f.away_score !== null);
        const upcoming = fixtures.filter((f) => f.status_short === "NS" && Date.parse(f.kickoff_at) > now);
        const articles = [...(arts ?? [])].sort((a, b) => chatPriority(b.title) - chatPriority(a.title));
        const priorMedia = last?.media as { snapshots?: ScoreSnapshot[] } | null;
        const previous = Array.isArray(priorMedia?.snapshots) ? priorMedia.snapshots : [];
        // Keep the last observed score in existing bot-message metadata; no new tables.
        if (last && now - Date.parse(last.created_at) < 90_000) return Response.json({ ok: true, skipped: "recent_run", inserted: 0 });
        const star = live.filter((f) => STAR_RX.test(`${f.home_team_name} ${f.away_team_name} ${f.league_name}`));
        const pool = star.length ? star : live;
        const threads = star.length ? 3 : live.length ? 2 : Math.random() < 0.5 ? 1 : 0;

        const rows: { open: string; reply: string; team: string | null }[] = [];
        for (const f of [...live, ...finished]) {
          const reaction = scoreReaction(f, previous.find((p) => p.fixture_id === f.fixture_id));
          if (reaction) rows.push({ open: informal(reaction), reply: informal("no manches!! ahora sí se puso bueno, no canten victoria todavía"), team: null });
        }
        const used = new Set<string>();
        const author = () => {
          let a = pick(ALIASES) ?? "DaniGol";
          while (used.has(a) && used.size < ALIASES.length) a = pick(ALIASES) ?? "DaniGol";
          used.add(a);
          return { author_name: a, author_color: colorFor(a) };
        };
        for (let i = 0; i < threads; i++) {
          const useMatch = pool.length && Math.random() < 0.65;
          let open: string, reply: string, team: string | null = null;
          if (useMatch) {
            const f = pick(pool);
            if (!f) continue;
            team = Math.random() < 0.5 ? f.home_team_name : f.away_team_name;
            const v = { T: casualTeam(team ?? ""), H: casualTeam(f.home_team_name), A: casualTeam(f.away_team_name), S: `${f.home_score ?? 0}-${f.away_score ?? 0}` };
            const pair = pick(MATCH_DEBATES);
            if (!pair) continue;
            open = Math.random() < 0.2 ? informal(teamChant(team ?? "")) : fill(pair[0], v);
            reply = fill(pair[1], v);
          } else if ((finished.length || upcoming.length) && Math.random() < 0.5) {
            const result = finished.length && (!upcoming.length || Math.random() < 0.65) ? pick(finished.slice(0, 8)) : undefined;
            if (result) {
              open = informal(`${casualTeam(result.home_team_name)} ${result.home_score}-${result.away_score} ${casualTeam(result.away_team_name)}, ya terminó. ustedes cómo lo ven?`);
              reply = informal("el resultado es una cosa, pero yo quiero leer el análisis, no me quedo solo con eso");
            } else {
              const next = pick(upcoming.slice(0, 8));
              if (!next) continue;
              const date = new Date(next.kickoff_at).toLocaleString("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
              open = informal(`${casualTeam(next.home_team_name)} vs ${casualTeam(next.away_team_name)} el ${date} hora de Mexico, quién se apunta?`);
              reply = informal("yo!! pero nada de darlo por ganado desde ahorita eh");
            }
          } else {
            const a = pick(articles.slice(0, 8));
            const title = a?.title ?? "";
            const relevantFacts = facts.filter((fact) => {
              const short = casualTeam(fact.team, () => 0);
              return `${title} ${live.map((f) => `${f.home_team_name} ${f.away_team_name}`).join(" ")}`.toLowerCase().includes(short.toLowerCase());
            });
            const priorityFacts = facts.filter((fact) => chatPriority(fact.team) > 0);
            const fact = pick(relevantFacts.length ? relevantFacts : priorityFacts.length ? priorityFacts : facts);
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
              const v = { N: title.replace(/FC Barcelona/gi, "Barca").replace(/Atl[eé]tico(?: de)? Madrid/gi, "Atleti").replace(/Los Angeles FC/gi, "LA").replace(/Real Madrid/gi, "Madrid").replace(/Manchester United/gi, "United").replace(/Manchester City/gi, "City").slice(0, 150) };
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
            .insert({ author_type: "bot", ...author(), team: r.team, content: r.open, ...(inserted === 0 ? { media: { type: "ambient_context", snapshots: fixtures.map((f) => ({ fixture_id: f.fixture_id, home_score: f.home_score, away_score: f.away_score })) } } : {}) } as never)
            .select("id")
            .single();
          if (!first) continue;
          inserted++;
          if (first && Math.random() < 0.9) {
            await supabaseAdmin
              .from("chat_messages")
              .insert({ author_type: "bot", ...author(), content: r.reply, reply_to: first.id } as never);
            inserted++;
          }
        }
        return Response.json({ ok: true, live: live.length, star: star.length, inserted });
      },
    },
  },
});
