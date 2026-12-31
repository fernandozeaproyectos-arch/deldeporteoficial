import { describe, expect, it } from "vitest";
import {
  insertInto,
  reorder,
  slots,
  titleFromFile,
  withHashtags,
  zonedToUtc,
} from "../src/lib/social/studio";
import {
  beforeAfter,
  bestTimes,
  comparePeriods,
  dailyCumulative,
  engagementRate,
  followersAt,
  project,
  toCsv,
  totals,
  type Video,
} from "../src/lib/social/analytics";

const plan = { startDate: "2027-01-10", perDay: 1, times: ["18:00"], timeZone: "Europe/Madrid" };
const iso = (t: number) => new Date(t).toISOString();

describe("Studio: programación automática", () => {
  it("convierte la hora de Madrid a UTC, también con horario de verano", () => {
    expect(iso(zonedToUtc("2027-01-10", "18:00", "Europe/Madrid"))).toBe(
      "2027-01-10T17:00:00.000Z",
    );
    expect(iso(zonedToUtc("2027-07-10", "18:00", "Europe/Madrid"))).toBe(
      "2027-07-10T16:00:00.000Z",
    );
    expect(iso(zonedToUtc("2027-03-28", "12:00", "Europe/Madrid"))).toBe(
      "2027-03-28T10:00:00.000Z",
    );
  });
  it("30 vídeos a 1 por día ocupan 30 días seguidos", () => {
    const s = slots(plan, 30, { now: 0 });
    expect(s).toHaveLength(30);
    expect(iso(s[0])).toBe("2027-01-10T17:00:00.000Z");
    expect(iso(s[29])).toBe("2027-02-08T17:00:00.000Z");
  });
  it("reparte varios vídeos al día en las horas elegidas y salta las horas ya pasadas", () => {
    const now = zonedToUtc("2027-01-10", "13:00", "Europe/Madrid");
    const s = slots({ ...plan, perDay: 2, times: ["20:00", "09:00"] }, 3, { now });
    expect(s.map(iso)).toEqual([
      "2027-01-10T19:00:00.000Z",
      "2027-01-11T08:00:00.000Z",
      "2027-01-11T19:00:00.000Z",
    ]);
  });
  it("exige tantos horarios como vídeos por día", () => {
    expect(() => slots({ ...plan, perDay: 2 }, 2)).toThrow();
  });
  it("añadir al final continúa después del último programado", () => {
    const last = zonedToUtc("2027-01-12", "18:00", "Europe/Madrid");
    expect(iso(slots(plan, 1, { after: last, now: 0 })[0])).toBe("2027-01-13T17:00:00.000Z");
  });
  it("insertar en una fecha empuja los siguientes sin duplicar huecos", () => {
    const ex = [0, 1, 2].map((i) => ({
      id: "v" + i,
      at: zonedToUtc(`2027-01-1${i}`, "18:00", "Europe/Madrid"),
    }));
    const r = insertInto(plan, ex, 1, zonedToUtc("2027-01-11", "00:00", "Europe/Madrid"), 0);
    expect(iso(r.newSlots[0])).toBe("2027-01-11T17:00:00.000Z");
    expect(r.moved.map((m) => [m.id, iso(m.at)])).toEqual([
      ["v1", "2027-01-12T17:00:00.000Z"],
      ["v2", "2027-01-13T17:00:00.000Z"],
    ]);
  });
  it("reordenar conserva las mismas fechas", () => {
    const ex = [
      { id: "a", at: 1 },
      { id: "b", at: 2 },
    ];
    expect(reorder(ex, ["b", "a"])).toEqual([
      { id: "b", at: 1 },
      { id: "a", at: 2 },
    ]);
    expect(() => reorder(ex, ["a"])).toThrow();
  });
  it("sugiere un título del archivo y añade hashtags sin repetir", () => {
    expect(titleFromFile("mourinho_llega-a-valdebebas.mp4")).toBe("Mourinho llega a valdebebas");
    expect(withHashtags("Hola #RealMadrid", ["realmadrid", "Valdebebas"])).toBe(
      "Hola #RealMadrid\n\n#Valdebebas",
    );
  });
});

const v = (o: Partial<Video>): Video => ({
  id: Math.random().toString(),
  platform: "instagram",
  kind: "reel",
  caption: "",
  title: null,
  permalink: null,
  thumb: null,
  published_at: "2027-01-01T18:00:00Z",
  duration_s: null,
  checked_at: null,
  views: null,
  reach: null,
  likes: null,
  comments: null,
  shares: null,
  saves: null,
  avg_watch_ms: null,
  total_watch_ms: null,
  interactions: null,
  ...o,
});

describe("Analytics: cálculos sin inventar datos", () => {
  it("suma solo lo que existe y deja en null lo no disponible", () => {
    const t = totals([v({ views: 100, likes: 10 }), v({ views: 300, likes: 20, comments: 5 })]);
    expect(t.views).toBe(400);
    expect(t.saves).toBeNull();
    expect(t.engagements).toBe(35);
    expect(t.avgViews).toBe(200);
    expect(engagementRate(v({ views: 0, likes: 3 }))).toBeNull();
  });
  it("compara el periodo con el anterior", () => {
    const d = Date.parse("2027-01-10T00:00:00Z");
    const c = comparePeriods(
      [
        v({ published_at: "2027-01-12T00:00:00Z", views: 200 }),
        v({ published_at: "2027-01-05T00:00:00Z", views: 100 }),
      ],
      d,
      d + 7 * 86400000,
    );
    expect(c.change.views).toBe(100);
  });
  it("antes y después de la fecha base", () => {
    const r = beforeAfter(
      [
        v({ published_at: "2026-12-01T00:00:00Z", views: 100 }),
        v({ published_at: "2027-01-05T00:00:00Z", views: 400 }),
      ],
      Date.parse("2027-01-01T00:00:00Z"),
    );
    expect(r.before.avgViews).toBe(100);
    expect(r.after.avgViews).toBe(400);
    expect(r.change.avgViews).toBe(300);
  });
  it("acumula por día con la última lectura de cada vídeo", () => {
    const s = dailyCumulative(
      [
        {
          media: "a",
          at: "2027-01-01T10:00:00Z",
          views: 10,
          likes: null,
          comments: null,
          shares: null,
          saves: null,
        },
        {
          media: "a",
          at: "2027-01-02T10:00:00Z",
          views: 50,
          likes: null,
          comments: null,
          shares: null,
          saves: null,
        },
        {
          media: "b",
          at: "2027-01-02T12:00:00Z",
          views: 5,
          likes: null,
          comments: null,
          shares: null,
          saves: null,
        },
      ],
      Date.parse("2026-12-30T00:00:00Z"),
      Date.parse("2027-01-03T00:00:00Z"),
    );
    expect(s.map((p) => [p.day, p.views])).toEqual([
      ["2027-01-01", 10],
      ["2027-01-02", 55],
      ["2027-01-03", 55],
    ]);
  });
  it("proyecta solo con 7 días o más", () => {
    expect(project([{ day: "a", views: 1 }])).toBeNull();
    const p = project(Array.from({ length: 10 }, (_, i) => ({ day: String(i), views: 100 * i })))!;
    expect(p.perDay).toBeCloseTo(100);
    expect(p.d30).toBe(900 + 3000);
  });
  it("mejores horarios en hora de Madrid", () => {
    const b = bestTimes([
      v({ published_at: "2027-01-04T19:00:00Z", views: 900 }),
      v({ published_at: "2027-01-05T08:00:00Z", views: 100 }),
    ]);
    expect(b.hours[0].label).toBe("Noche (20–24 h)");
    expect(b.weekdays[0].label).toBe("lunes");
  });
  it("seguidores en una fecha usan la lectura anterior más cercana", () => {
    const pts = [
      { at: "2027-01-01T00:00:00Z", followers: 100 },
      { at: "2027-01-10T00:00:00Z", followers: 150 },
    ];
    expect(followersAt(pts, Date.parse("2027-01-05T00:00:00Z"))).toMatchObject({
      followers: 100,
      exact: true,
    });
  });
  it("CSV con separador ; y comillas", () => {
    expect(toCsv([{ a: "x;y", b: 1.5 }])).toBe('\ufeffa;b\n"x;y";1,5');
  });
});

it("reprogramar a mano: hora local de la zona y vuelta a UTC", async () => {
  const { localDay, localTime, zonedToUtc } = await import("../src/lib/social/studio");
  const at = Date.UTC(2027, 0, 5, 17, 30); // 18:30 en Madrid (invierno)
  expect(localDay(at, "Europe/Madrid")).toBe("2027-01-05");
  expect(localTime(at, "Europe/Madrid")).toBe("18:30");
  expect(zonedToUtc(localDay(at, "Europe/Madrid"), localTime(at, "Europe/Madrid"), "Europe/Madrid")).toBe(at);
});

it("reprogramar: solo pendientes o fallidos, con fecha futura y permiso del corresponsal", async () => {
  const { readFileSync } = await import("node:fs");
  const srv = readFileSync("src/lib/social/studio.server.ts", "utf8");
  const fn = readFileSync("src/lib/social-studio.functions.ts", "utf8");
  expect(srv).toMatch(/export async function rescheduleGroup[\s\S]*\.in\("status", \["scheduled", "failed"\]\)/);
  expect(srv).toContain("Elige una fecha y hora futuras");
  expect(fn).toMatch(/data\.action === "reschedule" \|\| data\.action === "editVideo" \|\| data\.action === "now"\) &&\s*!\(await s\.groupsBelong\(\[data\.groupId\], a\.bureau\)\)/);
});

it("editar un vídeo programado: solo lo pendiente, archivo propio e historia fuera si dura más de 60 s", async () => {
  const { readFileSync } = await import("node:fs");
  const srv = readFileSync("src/lib/social/studio.server.ts", "utf8");
  const fn = readFileSync("src/lib/social-studio.functions.ts", "utf8");
  const body = srv.slice(srv.indexOf("export async function editGroup"), srv.indexOf("export async function cancelGroups"));
  expect(body).toContain('.eq("status", "scheduled")');
  expect(body).toContain('wanted({ kind: "story" }');
  expect(body).toContain('status: "cancelled"');
  expect(fn).toContain('data.video.path.startsWith(`${(context as any).userId}/`)');
});

it("publicar ahora: todo sale ya, con prioridad, máximo 10 y en una programación nueva", async () => {
  const { readFileSync } = await import("node:fs");
  const srv = readFileSync("src/lib/social/studio.server.ts", "utf8");
  const fn = readFileSync("src/lib/social-studio.functions.ts", "utf8");
  expect(srv).toContain("input.immediate && input.items.length > 10");
  expect(srv).toContain("let batchId = input.immediate ? undefined : input.batchId;");
  expect(srv).toContain("dates = input.items.map(() => now);");
  expect(srv).toContain("...(input.immediate ? { priority: true } : {})");
  // Un corresponsal sigue limitado a sus propios archivos también al publicar ya.
  expect(fn).toContain('Solo puedes programar tus propios vídeos');
  expect(fn).toContain("for (const id of r.ids) await processQueue({ only: id })");
});
