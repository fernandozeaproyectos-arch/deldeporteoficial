import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Directory, Desk } from "./bureau";
import { sameAuthor } from "./article-authors";
import { currentLimits } from "./dispatch-settings.server";
const db = supabaseAdmin as any;
async function rows(query: any): Promise<any[]> {
  const result = await query;
  if (result.error) throw Error("No se pudo consultar corresponsales");
  return result.data;
}
export async function loadBureau(
  mode: "public" | "mine" | "admin" | "editor",
  actor?: string,
  scope?: string,
): Promise<Directory | Desk> {
  const pub = mode === "public",
    admin = mode === "admin";
  // The preview is opt-in on loopback in development only. Never seed demo stories.
  if (
    pub &&
    import.meta.env.DEV &&
    process.env.BUREAU_DEMO === "1" &&
    process.env.SUPABASE_URL?.startsWith("http://127.0.0.1:")
  ) {
    return (await import("./bureau.demo")).sample();
  }
  let q = db.from("bureaus").select("*").order("name");
  if (scope && admin) q = q.eq("slug", scope);
  if (pub) q = q.eq("visible", true);
  if (mode === "mine") q = q.eq("account", actor);
  const people = await rows(q);
  const slugs = people.map((p) => p.slug);
  const projects = slugs.length
    ? await rows(db.from("bureau_series").select("*").in("bureau", slugs).order("name"))
    : [];
  const visible = projects.filter((p) => !pub || p.visible);

  const fields =
    "id,slug,title,excerpt,image_url,video_url,published_at,category,author,author_id,bureau_stories(kind,bureau,series,stream,simulcast,live_source,begins,ends_at,confirmed,topic,recorded" +
    (pub ? "" : ",feedback,asset,poster") +
    ")";
  let articles = db
    .from("articles")
    .select(
      fields +
        (scope && admin ? ",target:bureau_stories()" : "") +
        (pub
          ? ""
          : ",status,content,updated_at,scheduled_at,gallery_images,editorial_photos(id,owner_id)"),
    )
    .eq("content_origin", "correspondent")
    .eq("is_original", true);
  if (pub) articles = articles.eq("status", "published").lte("published_at",new Date().toISOString()).not("approved_at", "is", null);
  if (mode === "mine") articles = articles.eq("author_id", actor);
  if (scope && admin && people.length) {
    const owner = people[0].account;
    articles = articles.eq("target.bureau", scope);
    articles = owner
      ? articles.or("author_id.eq." + owner + ",target.not.is.null")
      : articles.not("target", "is", null);
  }
  const data = people.length
    ? await rows(
        articles.order(pub ? "published_at" : "updated_at", { ascending: false }).limit(250),
      )
    : [];
  const stories = await Promise.all(
    data
      .filter(
        (a) =>
          !pub ||
          !a.bureau_stories?.stream ||
          (a.bureau_stories.stream === "En vivo" &&
            a.bureau_stories.confirmed &&
            Date.parse(a.bureau_stories.ends_at) > Date.now()),
      )
      .filter((a) =>
        people.some((p) =>
          a.author_id ? p.account === a.author_id : p.slug === a.bureau_stories?.bureau,
        ),
      )
      .map(
        async ({
          author: signature,
          author_id,
          bureau_stories: m,
          gallery_images: gallery,
          editorial_photos: photos,
          ...a
        }) => {
          const bureau = author_id ? people.find((p) => p.account === author_id).slug : m.bureau;
          const story = {
            ...a,
            signature,
            quick: !!m?.bureau,
            topic: m?.topic,
            recorded: m?.recorded,
            stream: m?.stream,
            simulcast: m?.simulcast,
            live_source: m?.live_source,
            begins: m?.begins,
            ends_at: m?.ends_at,
            confirmed: m?.confirmed,
            bureau,
            kind: m?.kind || "Artículo",
            series: visible.find((p) => p.slug === m?.series && p.bureau === bureau)?.slug || null,
          };
          if (pub) return story;
          async function sign(id?: string) {
            if (!id) return;
            const { data: file } = await db
              .from("dispatch_files")
              .select("owner_id,mime")
              .eq("article", a.id)
              .eq("id", id)
              .maybeSingle();
            if (file)
              return (
                await db.storage
                  .from("dispatch-media")
                  .createSignedUrl(
                    file.owner_id + "/" + id,
                    file.mime === "image/jpeg" ? 300 : 4500,
                  )
              ).data?.signedUrl;
          }
          return {
            ...story,
            gallery:
              admin && scope && Array.isArray(gallery)
                ? await Promise.all(
                    gallery.flatMap((x: any) => {
                      const id =
                        typeof x?.url === "string" &&
                        x.url.match(/^\/api\/public\/media\/([a-f0-9-]{36})$/)?.[1];
                      return id ? [sign(id).then((url) => ({ id, url: url || "" }))] : [];
                    }),
                  )
                : undefined,
            asset: m?.asset,
            poster: m?.poster,
            preview: await sign(m?.asset),
            thumb: await sign(m?.poster),
            feedback: m?.feedback || "",
            photos: await Promise.all(
              (photos || [])
                .filter((p: any) => mode !== "mine" || p.owner_id === actor)
                .map(async (p: any) => {
                  const file = await db.storage
                    .from("editorial-private")
                    .createSignedUrl(p.owner_id + "/" + p.id + ".jpg", 300);
                  return { id: p.id, url: file.data?.signedUrl || "" };
                }),
            ),
          };
        },
      ),
  );
  const ids = people.map((x) => x.account).filter(Boolean);
  const access =
    !pub && ids.length && (admin || mode === "mine")
      ? await rows(db.from("live_access").select("*").in("account", ids))
      : [];
  const grants = new Map(access.map(({ account, ...rest }) => [account, rest] as const));
  const result = {
    projects: visible,
    stories,
    people: people.map(({ account, ...p }) =>
      pub ? p : { ...p, linked: !!account, live: grants.get(account) },
    ),
  };
  if (pub) return { ...result, demo: false };
  return {
    ...result,
    admin,
    history: admin
      ? await rows(
          db
            .from("live_log")
            .select("at_time,bureau,action,item")
            .order("at_time", { ascending: false })
            .limit(40),
        )
      : [],
    limits: await currentLimits(),
    invites: admin ? await rows(db.from("bureau_invites").select("id,bureau,email,expires")) : [],
  };
}

/** Public name and photo of the visible correspondents, for the site search. */
export async function publicPeople(): Promise<{ slug: string; name: string; portrait: string; portrait_y: number | null }[]> {
  const { data, error } = await db.from("bureaus").select("slug,name,portrait,portrait_y").eq("visible", true);
  if (error) throw error;
  return data ?? [];
}

// Public byline projection. Never return the linked account or a private profile.
export async function publicByline(
  id: string,
  signature?: string,
): Promise<{ slug: string; portrait: string; portrait_y: number | null } | null> {
  // Newsroom stories signed by a correspondent: matched by the public name of the profile.
  if (signature) {
    const { data: people } = await db.from("bureaus").select("slug,name,portrait,portrait_y").eq("visible", true);
    const match = (people ?? []).find((p: { name: string }) => sameAuthor(p.name, signature));
    return match ? { slug: match.slug, portrait: match.portrait, portrait_y: match.portrait_y } : null;
  }
  const { data } = await db.from("bureau_stories").select("bureau").eq("article", id).maybeSingle();
  if (!data?.bureau) return null;
  const { data: profile } = await db
    .from("bureaus")
    .select("slug,portrait,portrait_y")
    .eq("slug", data.bureau)
    .eq("visible", true)
    .maybeSingle();
  return profile || null;
}
