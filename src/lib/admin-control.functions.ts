import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { allowed, requireAction } from "./editorial-access";
import { ARTICLE_STATES, editorialDayStart, countOrNull, publicationRanking } from "./admin-control";

/** Read-only editorial snapshot. Never calls external APIs or publishes content. */
export const getControlCenter = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const roles = await requireAction(context, "cms");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const at = new Date().toISOString();
    const today = editorialDayStart(new Date(at));
    const counts = () => db.from("articles").select("id", { count: "exact", head: true });
    const [states, publishedToday, schedule, recent, overdue] = await Promise.all([
      Promise.all(ARTICLE_STATES.map(async status => countOrNull(await counts().eq("status", status)))),
      counts().eq("status", "published").gte("published_at", today).lte("published_at", at),
      db.from("articles").select("id,title,scheduled_at,author_id").eq("status", "scheduled")
        .not("scheduled_at", "is", null).order("scheduled_at", { ascending: true }).limit(30),
      db.from("articles").select("id,title,status,updated_at,author_id")
        .order("updated_at", { ascending: false }).limit(8),
      counts().eq("status", "scheduled").lt("scheduled_at", at),
    ]);
    // All correspondent operational/marketing data is restricted to admins.
    let admin = null;
    if (allowed(roles, "correspondentStats")) {
      const [people, linked, reviews, invites, sponsors, history, rankingPeople, rankingArticles] = await Promise.all([
        db.from("bureaus").select("slug", { count: "exact", head: true }),
        db.from("bureaus").select("slug", { count: "exact", head: true }).not("account", "is", null),
        counts().eq("content_origin", "correspondent").eq("is_original", true).eq("status", "review"),
        db.from("bureau_invites").select("id", { count: "exact", head: true }).gt("expires", at),
        db.from("bureau_series").select("slug,name,bureau,sponsor,since,until_day,visible", { count: "exact" })
          .not("sponsor", "is", null).neq("sponsor", "").order("name").limit(30),
        db.from("live_log").select("at_time,bureau,action,item").order("at_time", { ascending: false }).limit(8),
        db.from("bureaus").select("slug,name,account",{count:"exact"}).limit(1000),
        db.from("articles").select("author_id,bureau_stories(bureau)",{count:"exact"}).eq("content_origin","correspondent").eq("is_original",true).eq("status","published").gte("published_at",new Date(Date.parse(at)-30*86400000).toISOString()).lte("published_at",at).limit(1000),
      ]);
      admin = {
        people: countOrNull(people), linked: countOrNull(linked), reviews: countOrNull(reviews),
        invites: countOrNull(invites), sponsoredCount: countOrNull(sponsors),
        ranking: !rankingPeople.error && !rankingArticles.error && rankingPeople.data?.length === rankingPeople.count && rankingArticles.data?.length === rankingArticles.count
          ? publicationRanking(rankingPeople.data ?? [], rankingArticles.data ?? []).slice(0,10) : null,
        sponsors: sponsors.error ? null : sponsors.data,
        history: history.error ? null : history.data,
      };
    }
    const social = allowed(roles, "instagram") ? await Promise.all([
      db.from("social_posts").select("id", { count: "exact", head: true }).in("status", ["scheduled","publishing","processing"]),
      db.from("social_posts").select("id", { count: "exact", head: true }).eq("status", "failed"),
    ]) : null;
    return {
      social: social ? { pending: countOrNull(social[0]), failed: countOrNull(social[1]) } : null,
      at, counts: Object.fromEntries(ARTICLE_STATES.map((status, i) => [status, states[i]])),
      today: countOrNull(publishedToday), overdue: countOrNull(overdue),
      schedule: schedule.error ? null : schedule.data,
      recent: recent.error ? null : recent.data,
      admin,
    };
  });
