import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isEditorialPermissionError,hasEditorialPermissionError } from "../src/lib/rss-run-diagnostics.ts";

test("recognizes the production permission error in run details and drafts",()=>{
  const error="permission denied for function editorial_access";
  assert.equal(isEditorialPermissionError(error),true);
  assert.equal(isEditorialPermissionError("permission denied for function app_private.editorial_access"),true);
  assert.equal(hasEditorialPermissionError({drafts:[{reasons:["no se pudo guardar la nota: "+error]}]}),true);
  assert.equal(hasEditorialPermissionError({detail:JSON.stringify({reasons:[error]})}),true);
  assert.equal(hasEditorialPermissionError({detail:"sin candidatos",drafts:[]}),false);
  assert.equal(hasEditorialPermissionError(null),false);
});
test("migration is identical for both migration systems and does not grant any access or change tables",()=>{
  const a=readFileSync("supabase/migrations/20261220000500_story_theme_service_role_fix.sql","utf8");
  const b=readFileSync("drizzle/migrations/0029_story_theme_service_role_fix.sql","utf8");
  assert.equal(a,b);
  assert.match(a,/SECURITY INVOKER/i);
  assert.match(a,/ELSIF current_user = 'authenticated' THEN\s+IF NOT app_private\.editorial_access/);
  const statements=a.replace(/^--.*$/gm,"");
  assert.doesNotMatch(statements,/\b(?:GRANT|REVOKE|DROP|ALTER TABLE|DELETE FROM|UPDATE public\.articles)\b/i);
  assert.match(a,/NEW\.story_theme := NULL/);
});
