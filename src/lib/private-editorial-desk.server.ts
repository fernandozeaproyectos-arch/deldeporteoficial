import type { Desk } from "./bureau";

// This private loader is deliberately independent of the public directory.
// Its caller must verify the staff role before passing the service client.
async function readRows(query: any, label: string): Promise<any[]> {
  const result = await query;
  if (result.error || !Array.isArray(result.data)) throw Error("No se pudo consultar " + label + ".");
  return result.data;
}
export async function loadPrivateEditorialDesk(
  db: any, admin: boolean, scope: string | undefined,
  readLimits: () => Promise<Desk["limits"]>,
): Promise<Desk> {
  if (scope && !admin) throw Error("Forbidden");
  let profileQuery = db.from("bureaus").select("*").order("name");
  if (scope) profileQuery = profileQuery.eq("slug", scope);
  const profiles = await readRows(profileQuery, "los colaboradores");
  const slugs = profiles.map(p => p.slug);
  const accounts = profiles.map(p => p.account).filter(Boolean);
  const [projects, invites, access, history, limits] = await Promise.all([
    slugs.length ? readRows(db.from("bureau_series").select("*").in("bureau", slugs).order("name"), "los proyectos") : [],
    admin ? readRows(db.from("bureau_invites").select("id,bureau,email,expires"), "las invitaciones") : [],
    admin && accounts.length ? readRows(db.from("live_access").select("*").in("account", accounts), "los permisos de transmisión") : [],
    admin ? readRows(db.from("live_log").select("at_time,bureau,action,item").order("at_time",{ascending:false}).limit(40), "el registro de transmisiones") : [],
    readLimits(),
  ]);
  const grants = new Map(access.map(({account,...grant})=>[account,grant] as const));
  const people = profiles.map(({account,...p}) => ({...p,linked:!!account,live:grants.get(account)}));
  const result: Desk = {admin,people,projects,invites,history,limits,stories:[]};
  if (!slugs.length) return result;

  try {
    // Explicit editorial fields, never the public article projection.
    const projection = "id,slug,title,excerpt,image_url,video_url,published_at,category,author,author_id,status,content,updated_at,scheduled_at,gallery_images,editorial_photos(id,owner_id),bureau_stories(kind,bureau,series,stream,simulcast,live_source,begins,ends_at,confirmed,topic,recorded,feedback,asset,poster)";
    let query = db.from("articles").select(projection + (scope ? ",target:bureau_stories()" : ""))
      .eq("content_origin","correspondent").eq("is_original",true);
    if (scope) {
      const owner = profiles[0]?.account;
      query = query.eq("target.bureau",scope);
      query = owner ? query.or("author_id.eq."+owner+",target.not.is.null") : query.not("target","is",null);
    }
    const articles = await readRows(query.order("updated_at",{ascending:false}).limit(250),"las publicaciones");
    // Never label public records or partially projected responses as drafts/published.
    if (articles.some(a => typeof a.status !== "string")) throw Error("La consulta editorial no devolvió estados.");
    async function sign(article: string, id?: string) {
      if (!id) return undefined;
      const {data:file} = await db.from("dispatch_files").select("owner_id,mime").eq("article",article).eq("id",id).maybeSingle();
      if (!file) return undefined;
      const {data} = await db.storage.from("dispatch-media").createSignedUrl(file.owner_id+"/"+id,file.mime==="image/jpeg"?300:4500);
      return data?.signedUrl;
    }
    result.stories = await Promise.all(articles.flatMap(({author:signature,author_id,bureau_stories:m,gallery_images:gallery,editorial_photos:photos,target,...a})=>{
      const p = profiles.find(x=>x.slug===m?.bureau) ?? profiles.find(x=>!!author_id && x.account===author_id);
      if (!p) return [];
      const bureau = p.slug;
      return [(async()=>({
        ...a,signature,bureau,quick:!!m?.bureau,kind:m?.kind || "Artículo",
        topic:m?.topic,recorded:m?.recorded,stream:m?.stream,simulcast:m?.simulcast,
        live_source:m?.live_source,begins:m?.begins,ends_at:m?.ends_at,confirmed:m?.confirmed,
        series:projects.find(x=>x.slug===m?.series && x.bureau===bureau)?.slug || null,
        asset:m?.asset,poster:m?.poster,preview:await sign(a.id,m?.asset),thumb:await sign(a.id,m?.poster),
        feedback:m?.feedback || "",
        gallery:admin && scope && Array.isArray(gallery) ? await Promise.all(gallery.flatMap((x:any)=>{
          const id = typeof x?.url==="string" && x.url.match(/^\/api\/public\/media\/([a-f0-9-]{36})$/)?.[1];
          return id ? [sign(a.id,id).then(url=>({id,url:url || ""}))] : [];
        })) : undefined,
        photos:await Promise.all((photos || []).map(async (p:any)=>{
          const {data} = await db.storage.from("editorial-private").createSignedUrl(p.owner_id+"/"+p.id+".jpg",300);
          return {id:p.id,url:data?.signedUrl || ""};
        })),
      }))()];
    }));
  } catch {
    // Administration of profiles, projects and invites is independent of content.
    // Scoped publication editing and the editor queue must fail closed.
    if (scope || !admin) throw Error("No se pudieron cargar las publicaciones privadas. Intenta de nuevo.");
    result.storiesUnavailable = true;
  }
  return result;
}
