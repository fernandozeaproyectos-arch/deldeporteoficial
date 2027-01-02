// Previas automáticas de partidos importantes, escritas con plantillas a partir de
// DelDeporte Analytics (sin IA). Entre 36 y 12 h antes del partido, máximo 3 al día.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { matchCenter } from "@/lib/analytics/match.server";
import { reviewPublication } from "@/lib/content-quality";
import { buildPrevia } from "@/lib/previa";
import {
  LEAGUE_WEIGHT,
  leagueLogoUrl,
  MIN_SAMPLE,
  popularity,
  shortName,
  type CardSide,
  type DuelPayload,
} from "@/lib/ig-cards";
import {
  DUEL_MIN_SCORE,
  cardImageUrl,
  duelVisuals,
  leagueStatus,
  photoFor,
  teamLogo,
} from "@/lib/ig-cards.server";
import type { MatchCenter } from "@/lib/analytics/match.server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tablas sin tipos generados
const db = supabaseAdmin as any;
const HOUR = 3600_000;
export const PREVIA_WINDOW = { from: 12, to: 36 } as const;
export const MAX_PREVIAS_PER_DAY = 3;

type Fixture = {
  fixture_id: number;
  league_id: number;
  kickoff_at: string;
  home_team_name: string;
  away_team_name: string;
  home_team_logo: string | null;
  away_team_logo: string | null;
};
export type PreviaDecision = {
  fixture: string;
  score: number;
  decision: "publicar" | "publicada" | "descartada";
  why?: string;
  slug?: string;
  title?: string;
  status?: string;
  excerpt?: string;
  html?: string;
};

function side(
  center: MatchCenter,
  key: "a" | "b",
  name: string,
  crest: string | null,
): CardSide | null {
  const an = center.analysis;
  const t = an?.[key];
  if (
    !an ||
    !t ||
    t.summary.sample < MIN_SAMPLE ||
    t.summary.gfAvg === null ||
    t.summary.gaAvg === null
  )
    return null;
  const i = an.power.findIndex((r) => r.id === t.team.id);
  if (i < 0) return null;
  const s = t.summary;
  return {
    name,
    short: shortName(name),
    crest,
    power: an.power[i]!.power,
    rank: i + 1,
    gf: s.gfAvg!,
    ga: s.gaAvg!,
    win: s.winRate ?? 0,
    over: s.over25Rate ?? 0,
    form: s.games
      .slice(0, 5)
      .map((g) => g.result)
      .reverse(),
  };
}

export async function runPrevias({ dry, now = Date.now() }: { dry: boolean; now?: number }) {
  const decisions: PreviaDecision[] = [];
  const leagues = await leagueStatus(now);
  const active = leagues.filter((l) => l.active).map((l) => l.id);
  if (!active.length) return { decisions };
  const { data } = await db
    .from("football_fixtures")
    .select(
      "fixture_id, league_id, kickoff_at, home_team_name, away_team_name, home_team_logo, away_team_logo",
    )
    .in("league_id", active)
    .eq("status_short", "NS")
    .gte("kickoff_at", new Date(now + PREVIA_WINDOW.from * HOUR).toISOString())
    .lte("kickoff_at", new Date(now + PREVIA_WINDOW.to * HOUR).toISOString())
    .limit(300);
  const list = ((data ?? []) as Fixture[])
    .map((f) => ({
      f,
      score:
        (LEAGUE_WEIGHT[f.league_id] ?? 0) +
        popularity(f.home_team_name) +
        popularity(f.away_team_name),
    }))
    .filter((x) => x.score >= DUEL_MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
  const { count } = await db
    .from("articles")
    .select("id", { count: "exact", head: true })
    .like("slug", "previa-%")
    .gte("published_at", new Date(now - 24 * HOUR).toISOString());
  let room = Math.max(0, MAX_PREVIAS_PER_DAY - (count ?? 0));

  for (const { f, score } of list) {
    const label = `${f.home_team_name} vs ${f.away_team_name}`;
    const center = await matchCenter(f.fixture_id).catch(() => null);
    const previa = center && buildPrevia(center);
    if (!center || !previa) {
      decisions.push({
        fixture: label,
        score,
        decision: "descartada",
        why: "Sin datos suficientes (menos de 5 partidos por equipo)",
      });
      continue;
    }
    const { data: existing } = await db
      .from("articles")
      .select("id, status")
      .eq("slug", previa.slug)
      .maybeSingle();
    if (existing) {
      decisions.push({
        fixture: label,
        score,
        decision: "publicada",
        slug: previa.slug,
        status: existing.status,
      });
      continue;
    }
    if (room <= 0) {
      decisions.push({
        fixture: label,
        score,
        decision: "descartada",
        why: `Ya hay ${MAX_PREVIAS_PER_DAY} previas en 24 h`,
        title: previa.title,
      });
      continue;
    }
    const review = reviewPublication({
      title: previa.title,
      excerpt: previa.excerpt,
      content: previa.content,
      category: "futbol",
      preserveHeadline: true,
    });
    const blockers = review.ok ? [] : review.reasons;
    if (dry) {
      decisions.push({
        fixture: label,
        score,
        decision: "publicar",
        slug: previa.slug,
        title: previa.title,
        excerpt: previa.excerpt,
        html: previa.content,
        status: blockers.length ? "review" : "published",
        why: blockers.join(" ") || undefined,
      });
      room -= 1;
      continue;
    }
    // Portada: la misma pieza del Duelo en formato horizontal.
    const a = side(
      center,
      "a",
      center.match.home,
      await teamLogo(f.league_id, center.match.home, f.home_team_logo),
    );
    const b = side(
      center,
      "b",
      center.match.away,
      await teamLogo(f.league_id, center.match.away, f.away_team_logo),
    );
    let image: string | null = null;
    if (a && b) {
      const h = center.analysis!.h2hRecord;
      // Mismo fondo inmersivo que en redes: figuras y estadio del local con público.
      const v = await duelVisuals(f.home_team_name, f.away_team_name, f.league_id);
      a.star = v.aStar;
      b.star = v.bStar;
      const payload: DuelPayload = {
        kind: "duelo",
        league: { ...center.match.league, logo: leagueLogoUrl(f.league_id) },
        kickoff: center.match.kickoff,
        a,
        b,
        h2h: h.sample
          ? `Últimos ${h.sample} duelos: ${a.name} ${h.wins} · ${b.name} ${h.losses}${h.draws ? ` · ${h.draws} empates` : ""}`
          : null,
        sample: Math.min(center.analysis!.a!.summary.sample, center.analysis!.b!.summary.sample),
        photo: await photoFor([f.home_team_name, f.away_team_name]),
        stadium: v.stadium,
        credits: v.credits,
      };
      const { data: card } = await db
        .from("ig_card_posts")
        .upsert(
          {
            kind: "duelo",
            card_key: `previa:${f.fixture_id}`,
            league_id: f.league_id,
            teams: [a.name, b.name],
            payload,
            caption: "",
            status: "pending",
          },
          { onConflict: "card_key" },
        )
        .select("id")
        .single();
      if (card?.id) image = cardImageUrl(String(card.id), "wide");
    }
    if (!image) {
      decisions.push({
        fixture: label,
        score,
        decision: "descartada",
        why: "No se pudo generar la portada",
      });
      continue;
    }
    const nowIso = new Date().toISOString();
    const status = blockers.length ? "review" : "published";
    const { error } = await db.from("articles").insert({
      slug: previa.slug,
      title: review.clean.title || previa.title,
      excerpt: previa.excerpt,
      content: previa.content,
      category: "futbol",
      article_type: "reportaje",
      image_url: image,
      image_credit: "DelDeporte Analytics",
      author: "DelDeporte Analytics",
      content_origin: "automated",
      status,
      review_reason: blockers.length ? blockers.join(" ").slice(0, 600) : null,
      source: "DelDeporte Analytics · datos propios",
      source_url: null,
      needs_source_review: false,
      featured: false,
      published_at: nowIso,
      content_modified_at: nowIso,
      updated_at: nowIso,
    });
    if (error) {
      decisions.push({
        fixture: label,
        score,
        decision: "descartada",
        why: `Error al guardar: ${String(error.message).slice(0, 160)}`,
      });
      continue;
    }
    room -= 1;
    decisions.push({
      fixture: label,
      score,
      decision: "publicar",
      slug: previa.slug,
      title: previa.title,
      status,
    });
  }
  return { decisions };
}
