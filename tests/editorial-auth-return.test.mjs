import test from "node:test";
import assert from "node:assert/strict";
import { safeAuthReturn, isEditorialConsentReturn, isEditorialAuthReturn, editorialEmailReturn } from "../src/lib/editorial-auth-return.ts";

const consent = "/.lovable/oauth/consent?authorization_id=abc%2B123";
test("keeps the exact consent return including authorization_id", () => {
  assert.equal(safeAuthReturn(consent), consent);
  assert.equal(isEditorialConsentReturn(consent), true);
  const url = new URL(editorialEmailReturn("https://deldeporte.com", consent));
  assert.equal(url.origin, "https://deldeporte.com");
  assert.equal(url.pathname, "/auth");
  assert.equal(url.searchParams.get("redirect"), consent);
});
test("normal internal destinations remain intact", () => {
  assert.equal(safeAuthReturn("/admin?modulo=equipo#agenda"), "/admin?modulo=equipo#agenda");
  assert.equal(safeAuthReturn("/mi-redaccion"), "/mi-redaccion");
  assert.equal(isEditorialConsentReturn("/admin"), false);
});
test("rejects untrusted and normalized external redirects, malformed consent", () => {
  for (const value of ["https://evil.example", "//evil.example", "/\\evil.example", "/a/..//evil.example", "/auth", "/\n/evil.example", null]) {
    assert.equal(safeAuthReturn(value), "/");
    assert.equal(isEditorialConsentReturn(value), false);
  }
  for (const value of ["/.lovable/oauth/consent", "/.lovable/oauth/consent?authorization_id=", "/.lovable/oauth/consent?authorization_id=a&authorization_id=b"]) {
    assert.equal(isEditorialConsentReturn(value), false);
    assert.throws(() => editorialEmailReturn("https://deldeporte.com", value));
  }
});

test("direct CMS routes use editorial email login too, public routes do not", () => {
  assert.equal(isEditorialAuthReturn("/admin?modulo=portal"), true);
  assert.equal(isEditorialAuthReturn("/admin/articulos/nuevo"), true);
  assert.equal(isEditorialAuthReturn("/administer"), false);
  assert.equal(isEditorialAuthReturn("/mi-redaccion"), false);
  assert.equal(new URL(editorialEmailReturn("https://deldeporte.com", "/admin")).searchParams.get("redirect"), "/admin");
});
