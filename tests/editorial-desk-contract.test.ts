import { test } from "node:test";
import assert from "node:assert/strict";
import { assertEditorialDesk, readEditorialDesk } from "../src/lib/editorial-desk-contract";
const valid = { admin:true, people:[{slug:"test",linked:true}], projects:[], invites:[], stories:[{status:"published",photos:[]}] };
const capsule = (desk: unknown) => ({kind:"editorial-desk-v1",desk});
test("administrator receives the private response with editorial statuses",()=>assert.equal(readEditorialDesk(capsule(valid),true),valid));
test("public directory response is never mistaken for an editorial desk",()=>{
  const publicDirectory={people:[{slug:"test"}],projects:[],stories:[{title:"Video"}],demo:false};
  assert.throws(()=>readEditorialDesk(publicDirectory,true),/panel privado/);
  assert.throws(()=>assertEditorialDesk(publicDirectory),/incompleta/);
});
test("an editor cannot be presented as an administrator",()=>{
  assert.throws(()=>readEditorialDesk(capsule({...valid,admin:false}),true),/ADMIN/);
  assert.equal(readEditorialDesk(capsule({...valid,admin:false}),false).admin,false);
});
test("missing status or private editor fields fail instead of displaying zero counters",()=>{
  assert.throws(()=>readEditorialDesk(capsule({...valid,stories:[{title:"Video"}]}),true),/incompleta/);
  assert.throws(()=>readEditorialDesk(capsule({...valid,people:[{slug:"test"}]}),true),/incompleta/);
});
test("empty private editorial desks are valid",()=>assert.equal(readEditorialDesk(capsule({...valid,people:[],stories:[]}),true).stories.length,0));
