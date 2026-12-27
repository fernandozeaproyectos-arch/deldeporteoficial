import { expect, test } from "bun:test";
import { arrange, classify, clock, device, excluded, isoSeconds, nextCheck, parseChannelInput, regions, thumbnail, usable, videoKind, watchUrl, RADAR_LEGEND, type ApiVideo } from "../src/lib/radar";
import { RADAR_SUGGESTIONS } from "../src/lib/radar-sources";
import { ctr, summarize } from "../src/lib/radar-report";
import { allowed } from "../src/lib/editorial-access";

const id = "UC" + "a".repeat(22);
test("a channel can be given by address, user name or id, and nothing else is accepted", () => {
  expect(parseChannelInput(id)).toEqual({ by: "id", value: id });
  expect(parseChannelInput("https://www.youtube.com/channel/" + id + "/videos")).toEqual({ by: "id", value: id });
  expect(parseChannelInput("@clubamerica")).toEqual({ by: "forHandle", value: "@clubamerica" });
  expect(parseChannelInput("https://youtube.com/@clubamerica?si=x")).toEqual({ by: "forHandle", value: "@clubamerica" });
  expect(parseChannelInput("https://www.youtube.com/user/laliga")).toEqual({ by: "forUsername", value: "laliga" });
  expect(parseChannelInput("https://www.youtube.com/c/conmebol")).toEqual({ by: "forHandle", value: "@conmebol" });
  for (const bad of ["https://evil.com/@clubamerica", "https://youtube.com.evil.com/@x123", "https://www.youtube.com/watch?v=abcdefghijk", "https://www.youtube.com/channel/UCshort", "", "javascript:alert(1)", "https://youtu.be/abcdefghijk"])
    expect(parseChannelInput(bad)).toBeNull();
  for (const s of RADAR_SUGGESTIONS) expect(parseChannelInput(s.input)).not.toBeNull();
});

const video = (over: Partial<ApiVideo> = {}): ApiVideo => ({
  id: "abcdefghijk", snippet: { title: "Resumen", publishedAt: "2026-12-27T00:00:00Z", liveBroadcastContent: "none", thumbnails: { medium: { url: "https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg" }, high: { url: "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg" } } },
  contentDetails: { duration: "PT2M30S" }, status: { privacyStatus: "public", uploadStatus: "processed", madeForKids: false }, player: { embedWidth: "1280", embedHeight: "720" }, ...over,
});
test("shorts, live and upcoming videos are told apart", () => {
  expect(videoKind(video())).toBe("video");
  expect(videoKind(video({ player: { embedWidth: "720", embedHeight: "1280" } }))).toBe("short");
  expect(videoKind(video({ player: { embedWidth: "720", embedHeight: "1280" }, contentDetails: { duration: "PT5M" } }))).toBe("video");
  expect(videoKind(video({ player: undefined }))).toBe("video");
  expect(videoKind(video({ snippet: { ...video().snippet, liveBroadcastContent: "live" } }))).toBe("live");
  expect(videoKind(video({ snippet: { ...video().snippet, liveBroadcastContent: "upcoming" } }))).toBe("upcoming");
});
test("private, children's, age-restricted and unreachable videos never enter", () => {
  expect(usable(video())).toBe(true);
  expect(usable(video({ status: { privacyStatus: "private" } }))).toBe(false);
  expect(usable(video({ status: { privacyStatus: "unlisted" } }))).toBe(false);
  expect(usable(video({ status: { privacyStatus: "public", madeForKids: true } }))).toBe(false);
  expect(usable(video({ contentDetails: { duration: "PT1M", contentRating: { ytRating: "ytAgeRestricted" } } }))).toBe(false);
  expect(usable(video({ contentDetails: { regionRestriction: { allowed: ["JP"] } } }))).toBe(false);
  expect(usable(video({ contentDetails: { regionRestriction: { allowed: [] } } }))).toBe(false);
  expect(regions(video({ contentDetails: { regionRestriction: { blocked: ["US"] } } }))).toEqual({ restricted: true, reachable: true });
});
test("pictures come only from YouTube's own server and in 16:9 when offered", () => {
  expect(thumbnail(video())).toContain("mqdefault");
  expect(thumbnail(video({ snippet: { thumbnails: { medium: { url: "https://otro.com/a.jpg" } } } }))).toBeNull();
});
test("labels follow the title and fall back to the sport of the channel", () => {
  expect(classify("RESUMEN | Real Madrid 2-1 Sevilla | LaLiga", "futbol")).toEqual({ sport: "futbol", competition: "espana", topic: "resumen" });
  expect(classify("Rueda de prensa previa a la Champions League", "futbol")).toMatchObject({ competition: "champions", topic: "entrevista" });
  expect(classify("LeBron James domina a los Celtics", "futbol")).toMatchObject({ sport: "nba", competition: null });
  expect(classify("Un día en la fábrica", "formula-1")).toEqual({ sport: "formula-1", competition: null, topic: "noticias" });
  expect(classify("El mejor gol del año", "nba").sport).toBe("futbol");
});
test("excluded words match whole words without accents", () => {
  expect(excluded("Gran SORTEO de camisetas", ["sorteo"])).toBe("sorteo");
  expect(excluded("El sorteó la barrera", ["sorteo"])).toBe("sorteo");
  expect(excluded("Apuestas deportivas de hoy", ["apuesta"])).toBeNull();
  expect(excluded("Lo que sea", [""], [" "])).toBeNull();
});
test("quiet channels are asked less often", () => {
  const now = Date.parse("2026-12-27T12:00:00Z"), ago = (h: number) => new Date(now - h * 3.6e6).toISOString();
  const waits = [ago(1), ago(24), ago(100), ago(400), null].map((x) => Math.round((nextCheck(x, now) - now) / 60_000));
  expect(waits).toEqual([29, 59, 179, 719, 719]);
});
test("one channel does not take over, repeats go and featured videos lead", () => {
  const now = Date.parse("2026-12-27T12:00:00Z");
  const row = (n: string, channelId: string, h: number, over = {}) => ({ id: n, title: "Un título distinto " + n, channelId, priority: 3, publishedAt: new Date(now - h * 3.6e6).toISOString(), featured: false, ...over });
  const rows = [row("a1", "A", 1), row("a2", "A", 1.1), row("a3", "A", 1.2), row("b1", "B", 20), row("c1", "C", 30), row("d1", "D", 40, { featured: true }), row("r", "E", 2, { title: "Un título distinto a1" })];
  const out = arrange(rows, now).map((r) => r.id);
  expect(out.slice(0, 4)).toEqual(["d1", "a1", "b1", "c1"]);
  expect(out).not.toContain("r");
  expect(out).toHaveLength(6);
  expect(arrange([row("x", "A", 5), row("y", "B", 9, { priority: 5 })], now)[0]!.id).toBe("y");
});
test("durations, devices and addresses", () => {
  expect([isoSeconds("PT1H2M3S"), isoSeconds("PT45S"), isoSeconds("P0D"), isoSeconds("x")]).toEqual([3723, 45, null, null]);
  expect([clock(3723), clock(45)]).toEqual(["1:02:03", "0:45"]);
  expect(device("Mozilla/5.0 (iPhone) Mobile")).toBe("movil");
  expect(device("Mozilla/5.0 (Linux; Android 15; Pixel) Mobile Safari")).toBe("movil");
  expect(device("Mozilla/5.0 (Linux; Android 15; Tab)")).toBe("tablet");
  expect(device("Mozilla/5.0 (Windows NT 10.0)")).toBe("escritorio");
  expect(watchUrl("abcdefghijk")).toBe("https://www.youtube.com/watch?v=abcdefghijk");
});
test("only administrators manage sources; editors review; writers and correspondents do neither", () => {
  expect(allowed(["admin"], "radarSources")).toBe(true);
  expect(allowed(["editor"], "radarSources")).toBe(false);
  expect(allowed(["editor"], "radar")).toBe(true);
  for (const role of ["redactor", "contributor", "fotografo"]) expect(allowed([role], "radar")).toBe(false);
});
test("the report adds our own counts and never invents a rate", () => {
  const base = { day: "2026-12-27", channel: null, sport: "futbol", device: "movil", country: "MX" };
  const r = summarize([{ ...base, item: "a", line: "radar", impressions: 10, clicks: 2 }, { ...base, item: "b", line: "originals", impressions: 0, clicks: 0 }]);
  expect(ctr(r.lines.find((l) => l.key === "radar")!)).toBe(0.2);
  expect(ctr(r.lines.find((l) => l.key === "originals")!)).toBeNull();
});
test("the legend keeps the approved wording", () => expect(RADAR_LEGEND).toContain("Los derechos de propiedad intelectual corresponden a sus respectivos titulares"));

test("etiquetas con títulos reales de canales mixtos y de club", () => {
  const espn = { kind: "medio" as const, title: "ESPN MX" };
  const madrid = { kind: "club" as const, title: "Real Madrid" };
  const at = (title: string, channel: Parameters<typeof classify>[2]) => classify(title, "futbol", channel);
  expect(at("Illinois 35-14 North Carolina ¡FIGHTING ILLINI VENCE a TAR HEELS en el MAYO BOWL de DUKE! | Resumen", espn).sport).toBe("otros-deportes");
  expect(at("Oklahoma City Thunder 114-107 Minnesota Timberwolves | Thunder arrebata el triunfo", espn).sport).toBe("nba");
  expect(at("Super Bowl LX: resumen", espn).sport).toBe("nfl");
  expect(at("Un regreso inesperado", espn).sport).toBe("otros-deportes");
  expect(at("EL FIN DE UNA ERA: MESSI y CRISTIANO se despiden de los MUNDIALES | Futbol Picante", espn)).toMatchObject({ sport: "futbol", competition: "mundial" });
  expect(at("España 2026 vs España 2010 ¿Cuál tiene MEJORES JUGADORES?", espn)).toMatchObject({ sport: "futbol", competition: "espana" });
  expect(at("Strike a Christmas pose!", madrid)).toMatchObject({ sport: "futbol", competition: "espana" });
  expect(at("Real Madrid 3-0 Liverpool | Champions League", madrid).competition).toBe("champions");
  expect(at("Voit le cumplió el sueño a un par de aficionados", { kind: "competicion", title: "LIGA BBVA MX" }).competition).toBe("mexico");
  expect(at("Escucha la reacción de su compañero.", madrid).topic).toBe("noticias");
});
