import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { portalPhotoUrl, editorialSlug, uploadSignature, requestedStatus, requireSelectedAuthor } from "../src/lib/mcp/editorial-draft.ts";

test("only the canonical uploaded image endpoint is accepted", () => {
  const good = "https://www.deldeporte.com/api/public/article-image?path=00000000-0000-4000-8000-000000000001%2F1798733600-asset.jpg";
  assert.equal(portalPhotoUrl(good), true);
  for (const bad of [
    "http://www.deldeporte.com/api/public/article-image?path=x",
    "https://deldeporte.com.evil.test/api/public/article-image?path=x",
    good + "&other=1", good + "#fragment",
    "https://deldeporte.com/api/public/article-image?path=../secret",
    good.replace("www.deldeporte.com", "name:pass@www.deldeporte.com"),
  ]) assert.equal(portalPhotoUrl(bad), false);
});
test("editorial slug normalizes Spanish without changing attribution", () => {
  assert.equal(editorialSlug("¿Qué ocurrió en Valdebebas?"), "que-ocurrio-en-valdebebas");
});
test("file sniffing blocks mismatched content", () => {
  assert.equal(uploadSignature(Uint8Array.from([255,216,255,0,0,0,0,0,0,0,0,0])), "image/jpeg");
  assert.equal(uploadSignature(new Uint8Array(20)), null);
});
test("publication fails safely without demoting existing live articles", () => {
  assert.equal(requestedStatus("draft", "published", ["Falta portada"]), "review");
  assert.equal(requestedStatus("draft", undefined, []), "draft");
  assert.equal(requestedStatus("review", "published", []), "published");
  assert.throws(() => requestedStatus("published", undefined, ["Falta portada"]));
});
test("editorial tool uses role gate, existing audited delegation and drafts", () => {
  const read = name => readFileSync(new URL("../src/lib/mcp/tools/" + name + ".ts", import.meta.url), "utf8");
  const create = read("create-editorial-draft");
  assert.match(create, /requireAction\(context, "writeMcp"\)/);
  assert.match(create, /requireAction\(context, "roles"\)/);
  assert.match(create, /rpc\("quick_dispatch"/);
  assert.match(create, /rpc\("reassign_article"/);
  assert.match(create, /mode: "draft"/);
  assert.match(create, /status: "draft"/);
  assert.doesNotMatch(create, /supabaseAdmin/);
  const edit = read("edit-editorial-article");
  assert.match(edit, /requireAction\(context, "publish"\)/);
  assert.match(edit, /eq\("updated_at", current.updated_at\)/);
  assert.doesNotMatch(edit, /patch\.author/);
});

test("no correspondent is ever selected implicitly and attribution is explicit", () => {
  const options = [
    { key: "redaccion", name: "Redacción", kind: "newsroom" },
    { key: "correspondent:reporter-example", name: "Reportero", kind: "correspondent" },
  ];
  assert.equal(requireSelectedAuthor(options, "redaccion", false).kind, "newsroom");
  assert.throws(() => requireSelectedAuthor(options, "missing", true));
  assert.throws(() => requireSelectedAuthor(options, "correspondent:reporter-example", false));
  assert.equal(requireSelectedAuthor(options, "correspondent:reporter-example", true).name, "Reportero");
});
