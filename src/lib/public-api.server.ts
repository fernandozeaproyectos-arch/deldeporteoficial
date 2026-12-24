import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  ARTICLE_CARD_FIELDS,
  PUBLIC_ARTICLE_FIELDS,
  presentPublicArticle,
} from "./article-projection";
import { LEAGUE_ORDER, fixtureLeague } from "./football-leagues";
import type { articleQuerySchema, fixturesQuerySchema } from "./public-api";
import type { z } from "zod";
import type { CategorySlug } from "./categories";
import { sectionCategories } from "./public-sections";

const FIXTURE_FIELDS =
  "fixture_id, league_id, league_name, league_logo, country, season, round, kickoff_at, status_short, status_long, elapsed, home_team_name, home_team_logo, away_team_name, away_team_logo, home_score, away_score, venue, updated_at, finished_at";

const CHAT_FIELDS =
  "id, author_type, author_name, author_color, team, content, media, created_at, is_staff, pinned";

function publicClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("La conexión pública de datos no está configurada.");

  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export async function listPublicArticles(input: z.infer<typeof articleQuerySchema>) {
  const offset = (input.page - 1) * input.limit;
  let query = publicClient()
    .from("articles")
    .select(`${ARTICLE_CARD_FIELDS}, video_url, video_provider, is_live`)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + input.limit);

  if (input.type === "live") query = query.or("is_live.eq.true,article_type.eq.live");
  else if (input.type) query = query.eq("article_type", input.type as never);
  // «historias» es una selección editorial transversal, no una disciplina.
  if (input.category === "historias") query = query.not("story_theme", "is", null);
  // Una sección devuelve también las disciplinas integradas en ella (MotoGP en
  // Más deportes); «motogp» sigue funcionando como filtro propio.
  else if (input.category) query = query.in("category", sectionCategories(input.category as CategorySlug) as never);
  const term = (input.q ?? "").replace(/[%_,()]/g, "").trim();
  if (input.q && term) {
    const pattern = `%${term}%`;
    query = query.or(`title.ilike.${pattern},excerpt.ilike.${pattern}`);
  }

  const { data, error } = await query;
  if (error) throw new Error("No se pudieron consultar las noticias públicas.");
  const rows = (data ?? []) as unknown as Record<string, unknown>[];
  return {
    articles: rows.slice(0, input.limit).map(presentPublicArticle),
    pagination: { page: input.page, limit: input.limit, hasMore: rows.length > input.limit },
    filters: { category: input.category ?? null, q: input.q ?? null },
    updatedAt: new Date().toISOString(),
  };
}

export async function getPublicArticle(slug: string) {
  const { data, error } = await publicClient()
    .from("articles")
    .select(PUBLIC_ARTICLE_FIELDS)
    .eq("slug", slug)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw new Error("No se pudo consultar la noticia pública.");
  return data ? presentPublicArticle(data as unknown as Record<string, unknown>) : null;
}

export async function listPublicFixtures(input: z.infer<typeof fixturesQuerySchema>) {
  const now = new Date();
  const limit = input.limit ?? (input.view === "calendar" ? 100 : input.view === "results" ? 40 : 60);
  let query = publicClient().from("football_fixtures").select(FIXTURE_FIELDS);
  if (input.league !== undefined) query = query.eq("league_id", fixtureLeague(input.league));

  if (input.view === "results") {
    query = query
      .in("status_short", ["FT", "AET", "PEN"])
      .lte("kickoff_at", now.toISOString())
      .order("kickoff_at", { ascending: false })
      .limit(limit);
  } else if (input.view === "calendar") {
    // Con date: ese día en la zona horaria del cliente (tz = getTimezoneOffset). Sin date: hoy y dos días más.
    const start = input.date
      ? Date.parse(input.date + "T00:00:00Z") + (input.tz ?? 0) * 60_000
      : new Date(now).setHours(0, 0, 0, 0);
    const days = input.date ? 1 : 3;
    query = query
      .gte("kickoff_at", new Date(start).toISOString())
      .lt("kickoff_at", new Date(start + days * 86_400_000).toISOString())
      .order("kickoff_at", { ascending: true })
      .limit(limit);
  } else {
    query = query
      .gte("kickoff_at", new Date(now.getTime() - 6 * 3_600_000).toISOString())
      .lte("kickoff_at", new Date(now.getTime() + 24 * 3_600_000).toISOString())
      .order("kickoff_at", { ascending: true })
      .limit(limit);
  }

  const { data, error } = await query;
  if (error) throw new Error("No se pudieron consultar los partidos públicos.");
  return {
    fixtures: data ?? [],
    filters: { view: input.view, league: input.league ?? null, date: input.date ?? null },
    updatedAt: new Date().toISOString(),
  };
}

export async function listPublicStandings(league?: number) {
  let query = publicClient()
    .from("football_standings")
    .select("league_id,league_name,league_logo,season,rows,updated_at");
  if (league !== undefined) query = query.eq("league_id", league);
  const { data, error } = await query;
  if (error) throw new Error("No se pudieron consultar las posiciones públicas.");
  const standings = (data ?? []).sort((a, b) => {
    const aIndex = LEAGUE_ORDER.indexOf(a.league_id);
    const bIndex = LEAGUE_ORDER.indexOf(b.league_id);
    return (aIndex === -1 ? 999 : aIndex) - (bIndex === -1 ? 999 : bIndex);
  });
  return { standings, filters: { league: league ?? null }, updatedAt: new Date().toISOString() };
}

export async function listPublicChatMessages(limit: number) {
  const { data, error } = await publicClient()
    .from("chat_messages")
    .select(CHAT_FIELDS)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error("No se pudieron consultar los mensajes públicos.");
  const messages = (data ?? []).reverse();
  const pinned = messages.filter((message) => message.pinned).slice(-1)[0] ?? null;
  return { messages, pinned, updatedAt: new Date().toISOString() };
}
