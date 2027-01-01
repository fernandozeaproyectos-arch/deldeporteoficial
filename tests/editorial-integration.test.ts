// Run in a separate Bun process. Adapters are replaced before importing handlers.
import { expect, mock, test } from "bun:test";
let role = "contributor";
const userId = "00000000-0000-4000-8000-000000000001";
const supabase = {
  from(table:string) {
    if(table==="football_standings") return { select: (fields:string) => {
      expect(fields).toBe("league_id,league_name,league_logo,season,rows,updated_at");
      return {data:[]};
    }};
    if(table!=="user_roles") throw Error("Unexpected table: "+table);
    return { select: () => ({ eq: () => ({data:[{role}]}) }) };
  },
};
mock.module("@/integrations/supabase/client",()=>({supabase}));
mock.module("@/integrations/supabase/auth-middleware",()=>({requireSupabaseAuth:{}}));
mock.module("@tanstack/react-start",()=>({createServerFn:()=>({
  middleware(){return this}, inputValidator(){return this}, handler(fn:unknown){return fn},
})}));
mock.module("@lovable.dev/mcp-js",()=>({defineTool:(tool:unknown)=>tool, ToolError:Error}));
mock.module("../src/lib/mcp/supabase",()=>({supabaseForUser:()=>supabase,runtimeEnv:()=>undefined}));
for(const tool of ["publish-article","update-article","publish-to-instagram","list-recent-articles"]) {
  test("MCP denies contributor before data or token access: "+tool,async()=>{
    role="contributor";
    const {default:action}=await import("../src/lib/mcp/tools/"+tool);
    await expect(action.handler({status:"published",slug:"test"},{getUserId:()=>userId,isAuthenticated:()=>true})).rejects.toThrow("Forbidden");
  });
}
test("CMS and social server functions deny unprivileged identities before privileged imports",async()=>{
  const cms=await import("../src/lib/admin.functions") as any;
  const ig=await import("../src/lib/instagram.functions") as any;
  for(role of ["contributor","redactor","fotografo"]) {
    const actions=[ig.listInstagramQueue,ig.regenerateIgCaption,ig.publishArticleToInstagram,ig.setIgSkip,ig.saveIgCaption,ig.autoPublishArticleToInstagram,cms.reassignArticle,cms.assignRole,cms.deleteArticle];
    if(role==="contributor") actions.push(cms.listAdminArticles,cms.getAdminArticle,cms.uploadArticleImage);
    if(role!=="redactor") actions.push(cms.saveArticle);
    for(const action of actions) await expect(action({context:{supabase,userId},data:{}})).rejects.toThrow("Forbidden");
  }
});
test("cron rejects missing private credential",async()=>{
  const {authorizedRssRequest}=await import("../src/lib/rss-cycle-auth.server");
  expect(await authorizedRssRequest(new Request("https://example.invalid"))).toBe(false);
});
for(const name of ["SiteHeader","SiteFooter","LiveChat","LeagueSelector"]) mock.module("@/components/"+name,()=>({[name]:()=>null}));
mock.module("@/components/radar/RadarPreview",()=>({RadarPreview:()=>null,radarPreviewQuery:()=>({queryKey:["radar"],queryFn:async()=>[]})}));
mock.module("@/components/FootballFixtures",()=>({
  fixturesQuery:(mode:string)=>({queryKey:["football-fixtures",mode]}),FootballFixtures:()=>null,LiveBoard:()=>null,useBoard:()=>null,
}));
for(const [path,keys] of Object.entries({resultados:["board","results"],calendario:["board","calendar"],posiciones:["standings"],chat:[]})) {
  test("route smoke: "+path,async()=>{
    const {Route}=await import("../src/routes/"+path+".tsx");
    const queried:string[]=[];
    await Route.options.loader?.({context:{queryClient:{ensureQueryData:async(q:any)=>{
      queried.push(q.queryKey.at(-1));
      if(path==="posiciones") await q.queryFn();
    }}}});
    expect(queried).toEqual(keys);
    const canonical = Route.options.head().links.find((link:any) => link.rel === "canonical");
    expect(new URL(canonical.href).pathname).toBe("/"+path);
  });
}
test("saveArticle preserves historical authorship when an editor saves", async () => {
  role="editor";
  const {saveArticle}=await import("../src/lib/admin.functions") as any;
  mock.module("@/integrations/supabase/client.server",()=>({
    supabaseAdmin:{from:(name:string)=>{
      expect(name).toBe("profiles");
      return {upsert:async()=>({})};
    }},
  }));
  const data={id:userId,title:"Noticia de prueba",excerpt:"Resumen de prueba",content:"Un texto de prueba para revisar.",category:"futbol",article_type:"noticia",status:"draft",author:"Otra firma"};
  let saved:any; const signed:any[]=[];
  const writer={rpc:async(name:string,args:any)=>{signed.push([name,args]);return {};},from:(table:string)=>table==="user_roles"?supabase.from(table):{
    select:()=>({eq:()=>({maybeSingle:async()=>({data})})}),
    update:(payload:any)=>{
      saved=payload;
      return {eq:()=>({select:()=>({maybeSingle:async()=>({data:{id:userId}})})})};
    },
  }};
  const {author:_,...untouched}=data;
  await saveArticle({context:{userId,supabase:writer},data:untouched});
  expect(signed).toEqual([]);
  await saveArticle({context:{userId,supabase:writer},data});
  // A deliberate change goes through the audited function, never through the direct write.
  expect(signed).toEqual([["set_article_author",{p_id:userId,p_author:"Otra firma"}]]);
  expect(saved.editor_id).toBe(userId);
  for(const field of ["author_id","author","created_by","approved_by"]) expect(saved).not.toHaveProperty(field);
});
