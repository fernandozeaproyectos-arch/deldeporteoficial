import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {allowed,requireAction} from "../src/lib/editorial-access";
const context=(roles:string[], error:unknown=null, userId:string|null="user")=>({userId,supabase:{from(table:string){assert.equal(table,"user_roles");return{select(){return this},async eq(column:string,id:string){assert.equal(column,"user_id");assert.equal(id,userId);return {data:roles.map(role=>({role})),error};}}}}});
test("only administrator can query correspondent metrics",async()=>{
  for(const roles of [[],["contributor"],["editor"],["redactor"],["fotografo"],["contributor","admin"]]) {
    assert.equal(allowed(roles,"correspondentStats"),false);
    await assert.rejects(requireAction(context(roles),"correspondentStats"),/Forbidden/);
  }
  for(const roles of [["admin"],["admin","editor"]]) {
    assert.equal(allowed(roles,"correspondentStats"),true);
    assert.deepEqual(await requireAction(context(roles),"correspondentStats"),roles);
  }
  await assert.rejects(requireAction(context(["admin"],{message:"failed"}),"correspondentStats"),/Forbidden/);
  await assert.rejects(requireAction(context(["admin"],null,null),"correspondentStats"),/Forbidden/);
});
test("both server functions check admin permission before loading private datasets",()=>{
  const s=readFileSync("src/lib/stats.functions.ts","utf8");
  for(const name of ["correspondentStats","correspondentVideos"]) {
    const body=s.slice(s.indexOf("export const "+name+" ="));
    const guard=body.indexOf('await requireAction(context, "correspondentStats")');
    assert.ok(guard>=0 && guard<body.indexOf("await import("));
  }
  assert.ok(s.includes('rpc("count_story_view"'));
  const page=readFileSync("src/routes/_authenticated/mis-estadisticas.tsx","utf8");
  assert.ok(page.includes('allowed(roles, "correspondentStats")'));
  assert.ok(page.includes('redirect({ to: "/mi-redaccion" })'));
});
test("other contributor operations remain available, statistics do not",()=>{
  assert.equal(allowed(["contributor"],"submission"),true);
  assert.equal(allowed(["contributor"],"privatePhoto"),true);
  assert.equal(allowed(["editor"],"publish"),true);
  assert.equal(allowed(["editor"],"instagram"),true);
  const ui=readFileSync("src/components/Newsroom.tsx","utf8");
  assert.ok(!ui.includes('(!staff || data.admin) &&'));
});
