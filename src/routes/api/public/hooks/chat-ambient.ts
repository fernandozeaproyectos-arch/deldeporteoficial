import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { LIVE_STATUSES } from "@/lib/football";
import { colorFor } from "@/lib/chat-helpers";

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

const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)]!;
const typo = (s: string) =>
  Math.random() < 0.18
    ? s.replace("que", "q").replace("por qué", "xq").replace("también", "tmb").replace("á", "a")
    : s;
const emoji = (s: string) => (Math.random() < 0.3 ? `${s} ${pick(["😂", "🔥", "⚽", "🙄", "👏", "😤", "🤔"])}` : s);

const MATCH_OPEN = [
  "vamos {T} hoy se gana si o si",
  "{T} está jugando horrible, no se puede creer",
  "qué partidazo {H} vs {A}",
  "el árbitro ya se está robando el partido ",
  "con ese {S} no alcanza, hay que meter cambios ya",
  "{A} se ve mejor parado, se los digo",
  "falta mucho, todavía se puede voltear",
];
const MATCH_REPLY = [
  "no manches, {T} ha sido mejor todo el partido",
  "jajaja estás viendo otro partido",
  "neta? para mí el árbitro está bien",
  "nada que ver, el problema es el técnico",
  "eso dijiste la semana pasada y perdieron",
  "tienes razón pero falta contundencia",
  "ni de chiste, {T} no da para más",
];
const NEWS_OPEN = [
  "vieron esto? {N}",
  "{N}... no me lo esperaba",
  "esto de {N} va a dar mucho de que hablar",
  "ya era hora: {N}",
];
const NEWS_REPLY = [
  "pura especulación, hay que esperar",
  "a mí sí me parece buena noticia",
  "nah, eso no cambia nada",
  "lo veremos en la cancha, no en los periódicos",
  "totalmente de acuerdo",
  "jaja otra vez lo mismo cada semana",
];

function fill(t: string, v: Record<string, string>) {
  return emoji(typo(t.replace(/\{(\w)\}/g, (_, k) => v[k] ?? ""))).trim().slice(0, 300);
}

export const Route = createFileRoute("/api/public/hooks/chat-ambient")({
  server: {
    handlers: {
      GET: async () => {
        const [{ data: fx }, { data: arts }] = await Promise.all([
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
        ]);
        const live = (fx ?? []) as any[];
        const star = live.filter((f) => STAR_RX.test(`${f.home_team_name} ${f.away_team_name} ${f.league_name}`));
        const pool = star.length ? star : live;
        const threads = star.length ? 3 : live.length ? 2 : Math.random() < 0.5 ? 1 : 0;

        const rows: any[] = [];
        const used = new Set<string>();
        const author = () => {
          let a = pick(ALIASES);
          while (used.has(a) && used.size < ALIASES.length) a = pick(ALIASES);
          used.add(a);
          return { author_name: a, author_color: colorFor(a) };
        };
        for (let i = 0; i < threads; i++) {
          const useMatch = pool.length && Math.random() < 0.75;
          let open: string, reply: string, team: string | null = null;
          if (useMatch) {
            const f = pick(pool);
            team = Math.random() < 0.5 ? f.home_team_name : f.away_team_name;
            const v = { T: team!, H: f.home_team_name, A: f.away_team_name, S: `${f.home_score ?? 0}-${f.away_score ?? 0}` };
            open = fill(pick(MATCH_OPEN), v);
            reply = fill(pick(MATCH_REPLY), v);
          } else {
            const a = (arts ?? [])[Math.floor(Math.random() * Math.min(5, arts?.length ?? 0))] as any;
            if (!a) continue;
            const v = { N: String(a.title).slice(0, 120) };
            open = fill(pick(NEWS_OPEN), v);
            reply = fill(pick(NEWS_REPLY), v);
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
          if (first && Math.random() < 0.8) {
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
