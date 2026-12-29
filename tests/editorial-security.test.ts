import { expect, test } from "bun:test";
import { allowed, requireAction, stevenByline } from "../src/lib/editorial-access";
import { sanitizeArticleHtml } from "../src/lib/article-html";
import { readFileSync } from "node:fs";

for (const [role, actions] of Object.entries({
  anonymous: [], authenticated: [], contributor: ["submission","privatePhoto","socialImport"],
  fotografo: ["privatePhoto","photoAssignments"], redactor: ["cms","images","writeMcp","save"],
  editor: ["cms","images","instagram","publish","save","writeMcp"],
  admin: ["cms","images","instagram","publish","save","writeMcp","roles","socialImport"],
})) {
  test("permissions: "+role, async () => {
    const roles = ["anonymous","authenticated"].includes(role) ? [] : [role];
    const db = { from: () => ({ select: () => ({ eq: () => ({ data: roles.map(role => ({ role })) }) }) }) };
    for (const op of ["cms","images","instagram","publish","save","writeMcp","roles","submission","privatePhoto","photoAssignments","socialImport"] as const) {
      const result = await requireAction({ supabase: db, userId: role==="anonymous" ? null : "subject" },op).then(()=>true,()=>false);
      expect(result).toBe((actions as string[]).includes(op));
    }
  });
}
test("unknown and conflicting roles fail closed", () => {
  expect(allowed(["future"],"cms")).toBe(false);
  expect(allowed(["admin","contributor"],"publish")).toBe(false);
});
test("exact legacy signature only", () => {
  expect(stevenByline("Steven Cudriz")).toBe(true);
  expect(stevenByline("Invitado con Steven Cudriz")).toBe(false);
});
test("SSR allowlist preserves editorial markup", () => {
  const html='<h2>Título</h2><p><strong>Texto</strong> <a href="https://example.org">fuente</a></p>';
  expect(sanitizeArticleHtml(html)).toBe(html);
  expect(sanitizeArticleHtml('<script>bad()</script><iframe></iframe><img onerror="bad()" src="javascript:bad"><a href="java&#115;cript:bad">hola</a>')).not.toMatch(/bad|script|iframe|onerror/);
});
test("integration wiring: MCP, Instagram and automation", () => {
  const read=(name:string)=>readFileSync("src/"+name+".ts","utf8");
  for(const name of ["publish-article","update-article","list-recent-articles","publish-to-instagram"])
    expect(read("lib/mcp/tools/"+name)).toContain("await requireAction(");
  expect(read("lib/instagram.functions").match(/await requireAction\(context, "instagram"\)/g)?.length).toBe(7);
  for(const name of ["generate-news","publish-instagram","refresh-images","reprocess-ig-covers","reprocess-articles","sync-instagram","refresh-ig-token"]) {
    const src=read("routes/api/public/hooks/"+name);
    expect(src).toContain("await authorizedRssRequest(request)");
    if(name==="reprocess-ig-covers") {
      expect(src).toContain("GET: preserveOriginals, POST: preserveOriginals");
      expect(src).toContain("processed: 0");
      expect(src).not.toMatch(/supabaseAdmin|\.from\(|fetch\(/);
    } else if(!["refresh-ig-token","sync-instagram"].includes(name))
      expect(name==="reprocess-articles"?read("lib/reprocess-articles.server"):name==="publish-instagram"?read("lib/ig-auto.server"):src).toContain('.eq("is_original", false)');
  }
});
