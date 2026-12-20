import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {asCollaboratorPreview,previewRun} from "../src/lib/collaborator-preview";
import type {Desk} from "../src/lib/bureau";
const input = {admin:true,delegated:true,people:[{slug:"madrid"}],stories:[{bureau:"madrid"}],projects:[{bureau:"madrid"},{bureau:"other"}],invites:[{email:"private"}],history:[{}]} as unknown as Desk;
test("real selected contributor presentation removes administrative features without changing the session",()=>{
  const d=asCollaboratorPreview(input,"madrid");
  assert.equal(d.admin,false);assert.equal(d.delegated,false);
  assert.equal(input.admin,true);assert.equal(input.delegated,true);
  assert.deepEqual(d.invites,[]);assert.deepEqual(d.history,[]);
  assert.equal(d.projects.length,1);
});
test("preview refuses unverified or mixed collaborator responses",()=>{
  assert.throws(()=>asCollaboratorPreview({...input,admin:false},"madrid"));
  assert.throws(()=>asCollaboratorPreview(input,"other"));
  assert.throws(()=>asCollaboratorPreview({...input,storiesUnavailable:true},"madrid"));
  assert.throws(()=>asCollaboratorPreview({...input,stories:[{bureau:"other"}] as Desk["stories"]},"madrid"));
});
test("preview never calls save, upload, publish or other mutation callbacks",()=>{
  let notified=0, executed=0;
  const run=previewRun(()=>notified++);
  run(async()=>{executed++},"saved");
  assert.equal(executed,0);assert.equal(notified,1);
});
test("route checks administrator and all entry and return buttons are present",()=>{
  const route=readFileSync("src/routes/_authenticated/mi-redaccion.tsx","utf8");
  const ui=readFileSync("src/components/Newsroom.tsx","utf8");
  const admin=readFileSync("src/routes/_authenticated/admin.tsx","utf8");
  assert.ok(route.includes('allowed(roles, "roles")'));
  assert.ok(route.includes("administrator:true"));
  assert.ok(route.includes("readEditorialDesk("));
  assert.ok(ui.includes("onSubmitCapture={e => { e.preventDefault(); e.stopPropagation(); readOnly(); }}"));
  assert.ok(ui.includes("Regresar a Admin"));
  assert.ok(admin.includes("Ver como colaborador"));
});
