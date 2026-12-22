import type { supabaseAdmin } from "@/integrations/supabase/client.server";
import { LEAGUE_SLUGS } from "./analytics/leagues";
import { PUBLIC_CATEGORIES } from "./public-sections";

const HOST = "deldeporte.com";
/** Not a secret: the protocol proves ownership by serving it at /<key>.txt. */
export const INDEXNOW_KEY = "5bf044e5d089696c1c99ddf97abbb671";
const STATE = "indexnow:announced-v1";
const LOOK_BACK = 48 * 3_600_000;

/**
 * Tells Bing and the other IndexNow engines about each newly published story,
 * whoever wrote it. Runs with the news cycle; the stories already announced are
 * remembered, so each one is sent once and a failed call is retried next time.
 */
export async function announceNewArticles(client: typeof supabaseAdmin, send: typeof fetch = fetch) {
  const now = Date.now();
  const [saved, latest] = await Promise.all([
    client.from("app_secrets").select("value").eq("key", STATE).maybeSingle(),
    client
      .from("articles")
      .select("slug")
      .eq("status", "published")
      .gte("published_at", new Date(now - LOOK_BACK).toISOString())
      .lte("published_at", new Date(now).toISOString())
      .order("published_at", { ascending: false })
      .limit(1000),
  ]);
  if (saved.error || latest.error) throw new Error("No se pudo preparar el aviso a buscadores.");
  const known = new Set(saved.data ? (JSON.parse(saved.data.value) as string[]) : []);
  const current = (latest.data ?? []).map((a) => a.slug);
  const fresh = current.filter((slug) => !known.has(slug));
  const paths = fresh.map((slug) => `/noticia/${encodeURIComponent(slug)}`);
  // First run: also present the sections, including the new Analytics pages.
  if (!saved.data)
    paths.push(
      "/",
      ...PUBLIC_CATEGORIES.map((c) => `/categoria/${c.slug}`),
      "/analytics",
      ...Object.values(LEAGUE_SLUGS).map((slug) => `/analytics/${slug}`),
    );
  if (!paths.length) return 0;
  const response = await send("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host: HOST,
      key: INDEXNOW_KEY,
      keyLocation: `https://${HOST}/${INDEXNOW_KEY}.txt`,
      urlList: paths.map((path) => `https://${HOST}${path}`),
    }),
    signal: AbortSignal.timeout(6_000),
  });
  if (!response.ok) throw new Error(`IndexNow respondió ${response.status}.`);
  const { error } = await client
    .from("app_secrets")
    .upsert({ key: STATE, value: JSON.stringify(current), updated_at: new Date(now).toISOString() }, { onConflict: "key" });
  if (error) throw new Error("No se pudo guardar el aviso a buscadores.");
  return paths.length;
}
