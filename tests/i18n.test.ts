import { describe, expect, test } from "bun:test";
import { AsyncLocalStorage } from "node:async_hooks";
import { readFileSync } from "node:fs";
import { addMessages, lang, langOfPath, serverLang, tr, type Lang } from "../src/lib/i18n/core";
import en from "../src/lib/i18n/messages/en";
import pt from "../src/lib/i18n/messages/pt";
import { lp, toInternal, toPublic } from "../src/lib/i18n/paths";
import { isTranslated, pageLinks, pageUrl } from "../src/lib/i18n/seo";

const store = new AsyncLocalStorage<Lang>();
serverLang(() => store.getStore());
addMessages("en", en); addMessages("pt", pt);
const files = [...new Bun.Glob("src/**/*.{ts,tsx}").scanSync(".")].filter((f) => !f.includes("messages"));
const marks = (s: string) => (s.match(/\{\d\}/g) ?? []).sort().join();

describe("diccionarios", () => {
  test("todo texto de la interfaz existe en inglés y portugués", () => {
    const missing = new Set<string>();
    for (const f of files) for (const m of readFileSync(f, "utf8").matchAll(/\btr\(\s*("(?:[^"\\]|\\.)*")/g)) {
      const key = (JSON.parse(m[1]!) as string).trim();
      if (key && !/^og/.test(key) && (!(key in en) || !(key in pt))) missing.add(key);
    }
    expect([...missing]).toEqual([]);
  });
  test("mismas claves y los mismos huecos para datos", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(pt).sort());
    for (const k of Object.keys(en)) { expect([k, marks(en[k]!)]).toEqual([k, marks(k)]); expect([k, marks(pt[k]!)]).toEqual([k, marks(k)]); }
  });
  test("portugués de Brasil, no europeo", () => {
    expect(Object.values(pt).filter((t) => /\b(golos?|equipas?|guarda-redes|desporto|desportiv\w+|utilizador\w*|ecrã|telemóvel|contactos?|registo)\b/i.test(t.replace(/\S+@\S+/g, "")))).toEqual([]);
  });
});

test("cada petición conserva su idioma aunque se atiendan a la vez", async () => {
  const seen = await Promise.all(Array.from({ length: 60 }, (_, i) => (["es", "en", "pt"] as Lang[])[i % 3]!).map((code, i) => store.run(code, async () => {
    await new Promise((r) => setTimeout(r, (i * 7) % 11));
    return [code, lang(), tr("Jugadores")];
  })));
  for (const [asked, got] of seen) expect(got).toBe(asked);
  expect(new Set(seen.map((x) => x[2])).size).toBe(3);
});

describe("direcciones", () => {
  test("ida y vuelta sin perder nada", () => {
    for (const p of ["/", "/analytics", "/analytics/laliga", "/analytics/partido/a-b-1", "/clubes", "/clubes/real-madrid", "/jugadores/kylian-mbappe", "/categoria/futbol", "/noticia/clubes", "/politica-ia", "/mediakit"])
      for (const code of ["es", "en", "pt"] as Lang[]) { const u = toPublic(p, code); expect(toInternal(u)).toBe(p); expect(langOfPath(u)).toBe(code); if (code === "es") expect(u).toBe(p); }
  });
  test("las pedidas", () => {
    expect(["/", "/analytics", "/clubes"].map((p) => toPublic(p, "en"))).toEqual(["/en", "/en/analytics", "/en/clubs"]);
    expect(["/", "/analytics", "/clubes", "/jugadores/x"].map((p) => toPublic(p, "pt"))).toEqual(["/pt-br", "/pt-br/analytics", "/pt-br/clubes", "/pt-br/jogadores/x"]);
    expect(lp("/categoria/futbol?etiqueta=espana#a", "en")).toBe("/en/sports/football?etiqueta=espana#a");
  });
});

describe("buscadores", () => {
  const B = "https://deldeporte.com";
  test("equivalentes sólo donde hay traducción", () => {
    const links = store.run("en", () => pageLinks(B + "/clubes")) as { rel: string; href: string; hrefLang?: string }[];
    expect(links[0]).toEqual({ rel: "canonical", href: B + "/en/clubs" });
    expect(links.slice(1).map((l) => [l.hrefLang, l.href])).toEqual([["es", B + "/clubes"], ["en", B + "/en/clubs"], ["pt-BR", B + "/pt-br/clubes"], ["x-default", B + "/clubes"]]);
    expect(store.run("en", () => pageLinks(B + "/noticias"))).toEqual([]);
    expect(store.run("es", () => pageLinks(B + "/noticias"))).toEqual([{ rel: "canonical", href: B + "/noticias" }]);
    expect(isTranslated("/noticia/x")).toBe(false); expect(isTranslated("/")).toBe(false);
    expect(store.run("es", () => pageUrl(B + "/clubes"))).toBe(B + "/clubes");
  });
});
