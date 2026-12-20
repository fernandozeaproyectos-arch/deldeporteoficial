import { test } from "node:test";
import assert from "node:assert/strict";
import { loadPrivateEditorialDesk } from "../src/lib/private-editorial-desk.server";
import { assertEditorialDesk } from "../src/lib/editorial-desk-contract";
const limits = async()=>({bytes:2000,seconds:3600});
function fixture(articleMode:"ok"|"public"|"error"="ok") {
  const calls: {table:string,select?:string}[] = [];
  const rows: Record<string,any[]> = {
    bureaus:[{slug:"madrid",name:"Corresponsal",account:"owner",visible:false}],
    bureau_series:[{slug:"serie",bureau:"madrid",visible:false}],
    bureau_invites:[{id:"invite",bureau:"madrid",email:"test@example.invalid",expires:"2027-01-01"}],
    live_access:[{account:"owner",enabled:true}],
    live_log:[],
    articles:[{id:"article",title:"Test",author:"Corresponsal",author_id:"owner",status:"published",bureau_stories:{bureau:"madrid",kind:"Vídeo"},editorial_photos:[]}],
  };
  const db={from(table:string){
    const call:{table:string,select?:string}={table};calls.push(call);
    const q={select(projection:string){call.select=projection;return q},order(){return q},eq(){return q},in(){return q},limit(){return q},or(){return q},not(){return q},
      then(resolve: (r:any)=>void) {
        if(table==="articles" && articleMode==="error") return resolve({error:{message:"offline"}});
        if(table==="articles" && articleMode==="public") return resolve({data:[{title:"Public video"}]});
        return resolve({data:rows[table] ?? []});
      }};
    return q;
  }};
  return {db,calls};
}
test("admin receives hidden collaborator, invitation and real publication status without account ID",async()=>{
  const f=fixture();
  const result=await loadPrivateEditorialDesk(f.db,true,undefined,limits);
  assertEditorialDesk(result,true);
  assert.equal(result.people[0].visible,false);
  assert.equal(result.people[0].linked,true);
  assert.equal("account" in result.people[0],false);
  assert.equal(result.invites.length,1);
  assert.equal(result.stories[0].status,"published");
  assert.deepEqual(result.stories[0].photos,[]);
  assert.match(f.calls.find(x=>x.table==="articles")!.select!,/status,content,updated_at/);
});
test("public-like or failed publication query never blocks administrator profile management",async()=>{
  for(const mode of ["public","error"] as const) {
    const f=fixture(mode);
    const result=await loadPrivateEditorialDesk(f.db,true,undefined,limits);
    assertEditorialDesk(result,true);
    assert.equal(result.storiesUnavailable,true);
    assert.equal(result.people.length,1);
    assert.equal(result.invites.length,1);
  }
});
test("editor cannot view invitations or private live grants, and cannot scope another desk",async()=>{
  const f=fixture();
  const result=await loadPrivateEditorialDesk(f.db,false,undefined,limits);
  assert.equal(result.admin,false);
  assert.deepEqual(result.invites,[]);
  assert.ok(!f.calls.some(x=>x.table==="bureau_invites" || x.table==="live_access"));
  await assert.rejects(loadPrivateEditorialDesk(f.db,false,"madrid",limits),/Forbidden/);
});
test("editor and delegated publication scope fail closed on unavailable status",async()=>{
  const f=fixture("public");
  await assert.rejects(loadPrivateEditorialDesk(f.db,false,undefined,limits),/publicaciones privadas/);
  await assert.rejects(loadPrivateEditorialDesk(f.db,true,"madrid",limits),/publicaciones privadas/);
});
