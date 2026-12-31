import { test, expect } from "bun:test";
import { encode, decode } from "jpeg-js";
import { cleanPhoto, PHOTO_LIMIT } from "../src/lib/private-photo.server";
import { allowed } from "../src/lib/editorial-access";
import { sanitizeArticleHtml } from "../src/lib/article-html";

test("a private JPEG is re-encoded without comments", () => {
  const photo = encode({ width: 8, height: 8, data: Buffer.alloc(256), comments: ["internal-note"] });
  const clean = cleanPhoto(photo.data.toString("base64"));
  expect(decode(clean).width).toBe(8);
  expect(clean.includes("internal-note")).toBe(false);
});
test("no malformed base64, fake JPEG, appended data or oversized input", () => {
  for (const value of ["!abc!","/9j/2Q==",Buffer.alloc(PHOTO_LIMIT+1).toString("base64"),
    Buffer.concat([encode({width:1,height:1,data:Buffer.alloc(4)}).data,Buffer.from("extra")]).toString("base64")]) {
    expect(()=>cleanPhoto(value)).toThrow();
  }
});
test("compatible photographer roles accumulate without gaining publishing rights", () => {
  const roles=["fotografo","redactor"];
  expect(allowed(roles,"save")).toBe(true);
  expect(allowed(roles,"privatePhoto")).toBe(true);
  expect(allowed(roles,"publish")).toBe(false);
});
test("incompatible roles have no editorial or image access", () => {
  for(const op of ["privatePhoto","submission","cms","publish","instagram","roles"] as const)
    expect(allowed(["contributor","admin"],op)).toBe(false);
});
test("editorial markup preserved without executable attributes or arbitrary embeds",()=>{
  const html=sanitizeArticleHtml('<h2>Crónica</h2><blockquote>Test</blockquote><table><tr><td colspan="2">1</td></tr></table><video autoplay onerror="unsafe"><source src="https://example.invalid/a.mp4"><track src="/captions.vtt"></video><iframe src="https://example.invalid"></iframe>');
  expect(html).toContain('colspan="2"');
  expect(html).toContain("https://example.invalid/a.mp4");
  expect(html).toContain("/captions.vtt");
  expect(html).toContain('preload="metadata"'); // sin miniatura: se ve el primer fotograma
  expect(html).not.toMatch(/autoplay|onerror|iframe/);
});
