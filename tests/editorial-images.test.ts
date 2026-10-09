import { describe, expect, test } from "bun:test";
import {
  excludedTopicReason,
  isPriorityContext,
  selectBatchForCall,
  sportContext,
  unsupportedCategoryReason,
} from "@/lib/editorial-context";
import { editorialScore } from "@/lib/news-priority";
import { extraVerificationReason } from "@/lib/news-verification.server";
import { excerptProblem } from "@/lib/content-quality";
import { normalizeGeneratedDraft } from "@/lib/draft-normalizer";
import { evaluateCandidate, normalizeCategory, CandidateLedger } from "@/lib/news-source";
import { isReservedPriority } from "@/lib/ai-call-budget";
import {
  extractMainImageCandidates,
  imageDimensions,
  normalizeImageUrl,
  validateImageBytes,
} from "@/lib/cover-image";
import { fallbackAlt, fallbackCoverPath, fallbackCoverUrl, FALLBACK_CAPTION, FALLBACK_CREDIT } from "@/lib/cover-fallback";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const noRedirect = (async () => new Response(null, { status: 200 })) as unknown as typeof fetch;
const LONG =
  "El conjunto azulgrana se impuso con autoridad y sumó tres puntos que lo mantienen en la pelea por el liderato. El técnico destacó el trabajo defensivo del equipo durante la segunda parte y confirmó que no hay bajas.";

describe("flujo: exclusiones y prioridad con contexto", () => {
  test("Barça Femenil–Paris FC queda excluido antes de IA", async () => {
    expect(excludedTopicReason("Barça Femenil arrolla al Paris FC en la Champions femenina")).toContain("femenil");
    const r = await evaluateCandidate(
      { title: "Barça Femenil golea al Paris FC en el estreno europeo de la temporada", description: LONG, link: "https://www.fcbarcelona.com/es/noticias/femenino-paris", publishedAt: new Date().toISOString(), declaredCategory: "futbol" },
      { fetchImpl: noRedirect },
    );
    expect(r.eligible).toBe(false);
    expect(isPriorityContext("Barça Femenil golea al Paris FC")).toBe(false);
  });
  test("Castilla–Sant Andreu y Barça Atlètic no son prioritarios", () => {
    expect(isPriorityContext("Real Madrid Castilla empata con Sant Andreu en Can Dragó")).toBe(false);
    expect(isPriorityContext("Castilla empata con Sant Andreu")).toBe(false);
    expect(isPriorityContext("El Barça Atlètic suma su segunda victoria")).toBe(false);
    expect(isPriorityContext("Juvenil A del Real Madrid gana en la Youth League")).toBe(false);
  });
  test("Real Madrid de Euroliga no es prioritario ni fútbol ni NBA", () => {
    const t = "Real Madrid debuta en la Euroliga con victoria sobre Dubai Basketball con Tavares";
    expect(isPriorityContext(t)).toBe(false);
    expect(sportContext(t)).toBe("baloncesto-internacional");
    expect(unsupportedCategoryReason(t)).toBe("unsupported_category");
    expect(isReservedPriority(t)).toBe(false);
  });
  test("primer equipo y jugadores sí son prioritarios", () => {
    expect(isPriorityContext("El Real Madrid prepara el partido de LaLiga ante el Villarreal")).toBe(true);
    expect(isPriorityContext("Club América anuncia convocatoria para la jornada de Liga MX")).toBe(true);
    expect(isPriorityContext("Chivas define su once titular para el Apertura")).toBe(true);
    expect(isPriorityContext("El Barcelona ficha a un delantero para LaLiga")).toBe(true);
    expect(isPriorityContext("Mbappé marca doblete en el Bernabéu")).toBe(true);
    expect(isPriorityContext("Martín Palermo participará en el Olé Summit")).toBe(false);
  });
  test("categorías del menú son prioritarias; exclusión gana siempre", () => {
    for (const category of ["futbol", "formula-1", "nba", "tenis", "nfl", "motogp", "historias"]) {
      expect(isPriorityContext("Nota general de la jornada", { category })).toBe(true);
    }
    expect(isPriorityContext("Barça Femenil golea al Paris FC", { category: "futbol" })).toBe(false);
  });
  test("Champions League: prioridad muy alta siempre; Premier League prioritaria", () => {
    expect(isPriorityContext("La Champions League define los cruces de octavos")).toBe(true);
    expect(isPriorityContext("Jornada de Premier League: Arsenal no perdiona")).toBe(true);
    const champions = editorialScore({ title: "Sorteo de Champions League: así quedaron los grupos" });
    expect(champions.priority).toBe(true);
    expect(champions.score).toBeGreaterThanOrEqual(40);
    expect(editorialScore({ title: "La jornada de Premier League dejó sorpresas" }).priority).toBe(true);
  });
  test("lotes 7 y 8 sólo con prioritarios; nunca se completan", () => {
    const pool = [
      { t: "Barça Femenil golea al Paris FC", p: false },
      { t: "Castilla empata con Sant Andreu", p: false },
      { t: "Real Madrid gana en la Euroliga de baloncesto", p: false },
      { t: "Mbappé marca en LaLiga", p: true },
      { t: "Nota normal de natación municipal", p: false },
    ].map((x) => ({ ...x, p: isPriorityContext(x.t) }));
    const batch = selectBatchForCall(pool, { usedToday: 6, generalCalls: 6, max: 3, isPriority: (c) => c.p });
    expect(batch.map((b) => b.t)).toEqual(["Mbappé marca en LaLiga"]);
    expect(selectBatchForCall(pool.filter((x) => !x.p), { usedToday: 7, generalCalls: 6, max: 3, isPriority: (c) => c.p })).toEqual([]);
    expect(selectBatchForCall(pool, { usedToday: 2, generalCalls: 6, max: 3, isPriority: (c) => c.p })).toHaveLength(3);
  });
});

describe("flujo: verificación y categoría", () => {
  const v1 = { status: "single-source" as const, sources: ["ole.com.ar"], unconfirmed: false, resultStage: null };
  test("una fuente confiable basta para declaraciones (Palermo)", () => {
    expect(extraVerificationReason({ text: "Martín Palermo dijo en el Olé Summit que el fútbol argentino necesita cambios.", official: false, trusted: true, verification: v1 })).toBeNull();
  });
  test("resultado: oficial basta; sin oficial exige dos medios", () => {
    const text = "El Castilla empató 2-2 con el Sant Andreu.";
    expect(extraVerificationReason({ text, official: true, trusted: true, verification: v1 })).toBeNull();
    expect(extraVerificationReason({ text, official: false, trusted: true, verification: v1 })).toContain("result_not_verified");
    expect(extraVerificationReason({ text, official: false, trusted: true, verification: { ...v1, sources: ["a.com", "b.com"] } })).toBeNull();
  });
  test("Euroliga nunca es fútbol ni NBA", () => {
    const d = normalizeCategory("El Barça de baloncesto abre la Euroliga ante Anadolu Efes en el Palau Blaugrana", "futbol");
    expect(unsupportedCategoryReason("El Barça de baloncesto abre la Euroliga ante Anadolu Efes")).toBe("unsupported_category");
    expect(d.category === "nba" && d.confident).toBe(false);
  });
});

describe("flujo: entradilla única y registro", () => {
  test("90–260 completas se aceptan; el mensaje 120–220 no existe", () => {
    expect(excerptProblem("Almeyda lamentó que la Liga MX no se detuviera durante la fecha FIFA y pidió más descanso.")).toBeNull();
    const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
    for (const f of walk("src").filter((f) => /\.(ts|tsx)$/.test(f))) {
      expect(readFileSync(f, "utf8").includes("entre 120 y 220")).toBe(false);
    }
  });
  test("entradilla corta se completa con el cuerpo", () => {
    const n = normalizeGeneratedDraft({ title: "Tebas arremete contra el Real Madrid por sus acusaciones en LaLiga", excerpt: "Tebas respondió.", content: `${LONG}\n\n${LONG}\n\n${LONG}\n\n${LONG}` });
    expect(n.excerpt.length).toBeGreaterThanOrEqual(90);
    expect(excerptProblem(n.excerpt)).toBeNull();
  });
  test("todos los borradores terminan con estado", () => {
    const l = new CandidateLedger();
    for (const t of ["A", "B", "C"]) l.record(t, "sent_to_ai");
    l.update("A", "published"); l.update("B", "pending_post_ai", ["x"]); l.update("C", "parse_error", ["y"]);
    expect(l.entries.every((e) => e.outcome !== "sent_to_ai")).toBe(true);
  });
});

function jpeg(w: number, h: number): Uint8Array {
  return new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, h >> 8, h & 255, w >> 8, w & 255, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
}

describe("imágenes", () => {
  test("decodifica entidades HTML (Messi)", () => {
    expect(normalizeImageUrl("https://www.mcall.com/wp-content/uploads/2026/09/LIONEL_MESSI_84158.jpg?w=3580&#038;h=2387")).toBe(
      "https://www.mcall.com/wp-content/uploads/2026/09/LIONEL_MESSI_84158.jpg?w=3580&h=2387",
    );
    expect(normalizeImageUrl("/img/a.jpg?utm_source=x&w=1200", "https://ole.com.ar/nota")).toBe("https://ole.com.ar/img/a.jpg?w=1200");
  });
  test("prioridad JSON-LD > og:image > twitter; sin logotipos ni relacionadas", () => {
    const html = `<meta property="og:image" content="https://m.com/og.jpg"><meta name="twitter:image" content="https://m.com/tw.jpg">
      <script type="application/ld+json">{"@type":"NewsArticle","image":{"url":"https://m.com/ld.jpg"}}</script>
      <aside><img src="https://m.com/related.jpg"></aside><img src="https://m.com/logo.png">`;
    const c = extractMainImageCandidates(html, "https://m.com/nota");
    expect(c.map((x) => x.url)).toEqual(["https://m.com/ld.jpg", "https://m.com/og.jpg", "https://m.com/tw.jpg"]);
    expect(extractMainImageCandidates(`<meta property="og:image" content="https://m.com/logo-site.png">`, "https://m.com").length).toBe(0);
  });
  test("rechaza miniaturas, verticales, vacías y no-imágenes", () => {
    expect(imageDimensions(jpeg(1200, 675))).toEqual({ width: 1200, height: 675, type: "jpeg" });
    expect(validateImageBytes(jpeg(1200, 675), "image/jpeg").ok).toBe(true);
    expect(validateImageBytes(jpeg(300, 200), "image/jpeg").ok).toBe(false);
    expect(validateImageBytes(jpeg(900, 1600), "image/jpeg").ok).toBe(false);
    expect(validateImageBytes(new Uint8Array(), "image/jpeg").ok).toBe(false);
    expect(validateImageBytes(jpeg(1200, 675), "text/html").ok).toBe(false);
  });
  test("respaldo neutral, créditos y pie; nunca futbol.jpg ni logotipo", () => {
    expect(fallbackCoverPath("futbol")).toBe("/respaldo/futbol-neutral.jpg");
    expect(fallbackCoverUrl("futbol")).not.toContain("/respaldo/futbol.jpg");
    expect(fallbackAlt("futbol")).toBe("Imagen institucional de Fútbol de DelDeporte");
    expect(FALLBACK_CREDIT).toBe("DelDeporte");
    expect(FALLBACK_CAPTION).toBe("Imagen institucional de DelDeporte");
    const smart = readFileSync("src/components/SmartCover.tsx", "utf8");
    expect(/logo-horizontal|fallbackLogo/.test(smart)).toBe(false);
    expect(smart.includes("fallbackCoverPath")).toBe(true);
    const gen = readFileSync("src/routes/api/public/hooks/generate-news.ts", "utf8");
    expect(gen.includes("respaldo/futbol.jpg")).toBe(false);
  });
});
