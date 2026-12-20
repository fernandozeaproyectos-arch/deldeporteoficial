import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const ui=readFileSync("src/components/Newsroom.tsx","utf8");
const server=readFileSync("src/lib/bureau.functions.ts","utf8");
test("administrator opens collaborators, with separate visible sections and direct actions",()=>{
  assert.match(ui,/useState<AdminSection>\("people"\)/);
  for (const section of ["people","invites","publications","projects","stats","tools"]) assert.match(ui,new RegExp('section !== "'+section+'"'));
  for (const label of ["Nuevo colaborador","Editar perfil","Permisos","Estadísticas","Crear enlace de invitación"]) assert.ok(ui.includes(label));
  assert.match(ui,/openInvite\(p.slug\)/);
  assert.match(ui,/mode: who \? "update" : "create"/);
});
test("management is gated by server admin status and editor publications remain visible",()=>{
  assert.ok(ui.includes("staff && data.admin && <Manage"));
  assert.ok(ui.includes('hidden={staff && data.admin && section !== "publications"}'));
  assert.match(server,/await requireAction\(context, "roles"\)/);
  assert.match(server,/if \(data.op === "review"\) \{\s*await requireAction\(context, "publish"\)/);
  assert.match(ui,/if \(!staff && !ticket && data\)\s*return \(/);
});
