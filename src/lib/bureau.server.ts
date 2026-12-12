import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Directory, Desk } from "./bureau";
const db = supabaseAdmin as any;
async function rows(query: any): Promise<any[]> {
  const result = await query;
  if (result.error) throw Error("No se pudo consultar corresponsales");
  return result.data;
}
export async function loadBureau(
  mode: "public" | "mine" | "admin" | "editor",
  actor?: string,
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
  if (pub) q = q.eq("visible", true);
  if (mode === "mine") q = q.eq("account", actor);
  const people = await rows(q);
  const slugs = people.map((p) => p.slug);
  const projects = slugs.length
    ? await rows(db.from("bureau_series").select("*").in("bureau", slugs).order("name"))
    : [];
  const visible = projects.filter((p) => !pub || p.visible);
  const accounts = people.map((p) => p.account).filter(Boolean);
  const fields =
    "id,slug,title,excerpt,image_url,video_url,published_at,author,author_id,bureau_stories(kind,series" +
    (pub ? "" : ",feedback") +
    ")";
  let articles = db
    .from("articles")
    .select(
      fields + (pub ? "" : ",status,content,category,updated_at,editorial_photos(id,owner_id)"),
    )
    .eq("content_origin", "correspondent")
    .eq("is_original", true);
  if (pub) articles = articles.eq("status", "published").not("approved_at", "is", null);
  const data = accounts.length
    ? await rows(
        articles
          .in("author_id", accounts)
          .order(pub ? "published_at" : "updated_at", { ascending: false })
          .limit(250),
      )
    : [];
  const stories = await Promise.all(
    data.map(
      async ({
        author: signature,
        author_id,
        bureau_stories: m,
        editorial_photos: photos,
        ...a
      }) => {
        const bureau = people.find((p) => p.account === author_id).slug;
        const story = {
          ...a,
          signature,
          bureau,
          kind: m?.kind || "Artículo",
          series: visible.find((p) => p.slug === m?.series && p.bureau === bureau)?.slug || null,
        };
        if (pub) return story;
        return {
          ...story,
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
  const result = {
    projects: visible,
    stories,
    people: people.map(({ account, ...p }) => (pub ? p : { ...p, linked: !!account })),
  };
  if (pub) return { ...result, demo: false };
  return {
    ...result,
    admin,
    invites: admin ? await rows(db.from("bureau_invites").select("id,bureau,email,expires")) : [],
  };
}
