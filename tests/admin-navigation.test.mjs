import test from "node:test";
import assert from "node:assert/strict";
import { readBusinessSearch, readDeskSearch, BUSINESS_MODULES, DESK_SECTIONS } from "../src/lib/admin-navigation.ts";
import { allowed } from "../src/lib/editorial-access.ts";

test("all three business modules have directly addressable, validated search parameters", () => {
  for (const modulo of BUSINESS_MODULES) assert.deepEqual(readBusinessSearch({modulo}),{modulo});
  for (const modulo of [undefined,null,"stats","__proto__",["seo"],true]) assert.deepEqual(readBusinessSearch({modulo}),{});
});
test("correspondent sections accept only the known tab IDs", () => {
  for (const seccion of DESK_SECTIONS) assert.deepEqual(readDeskSearch({seccion}),{seccion});
  assert.deepEqual(readDeskSearch({seccion:"unknown"}),{});
});
test("business statistics remain administrator-only", () => {
  assert.equal(allowed(["admin"],"correspondentStats"),true);
  for (const role of ["editor","redactor","contributor","fotografo"]) assert.equal(allowed([role],"correspondentStats"),false);
  assert.equal(allowed([],"correspondentStats"),false);
});
