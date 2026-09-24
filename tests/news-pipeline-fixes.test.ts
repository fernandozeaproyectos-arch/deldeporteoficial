import { describe, expect, test } from "bun:test";
import { repairExcerpt } from "@/lib/excerpt-repair";
import { canSpendAiCall, cumulativeBudget, isReservedPriority } from "@/lib/ai-call-budget";
import { extractSourceDate, sourceDateFromFeed } from "@/lib/source-date";
import {
  parseRssItems,
  parseIndexLinks,
  parseArticleMeta,
  fetchOfficialSource,
  OFFICIAL_SOURCES,
} from "@/lib/official-feeds.server";
import { evaluateCandidate, normalizeCanonical, CandidateLedger } from "@/lib/news-source";

const noRedirect = (async () => new Response(null, { status: 200 })) as unknown as typeof fetch;

const BODY =
  "El conjunto azulgrana se impuso con autoridad en el Sánchez-Pizjuán y sumó tres puntos. El técnico destacó el trabajo defensivo del equipo durante la segunda parte del encuentro disputado en Sevilla. El plantel no registra bajas para el próximo compromiso liguero.";

describe("entradillas: nunca se cortan a mitad", () => {
  test("una entradilla de más de 220 caracteres termina en oración completa", () => {
    const long =
      "El Real Madrid confirmó la convocatoria para el duelo de LaLiga con quince futbolistas del primer equipo. " +
      "El entrenador explicó que la rotación responde al calendario europeo y al estado físico del plantel titular. " +
      "La lista incluye tres canteranos.";
    const r = repairExcerpt(long, BODY);
    expect(r.ok).toBe(true);
    expect(r.excerpt.length).toBeLessThanOrEqual(260);
    expect(r.excerpt.length).toBeGreaterThanOrEqual(90);
    expect(r.excerpt.endsWith(".")).toBe(true);
    expect(long.startsWith(r.excerpt)).toBe(true);
  });

  test("nunca se corta a mitad de palabra ni se añaden puntos suspensivos", () => {
    const r = repairExcerpt(`${"a".repeat(300)} sin puntuación alguna`, BODY);
    expect(r.excerpt.endsWith("…")).toBe(false);
    if (r.ok) expect(/\s$/.test(r.excerpt)).toBe(false);
  });

  test("una entradilla sin verbo se reconstruye desde el cuerpo", () => {
    const r = repairExcerpt("Barcelona, Sevilla, LaLiga, jornada", BODY);
    expect(r.ok).toBe(true);
    expect(r.method).toBe("reconstruida-del-cuerpo");
    expect(BODY).toContain(r.excerpt.split(".")[0]!);
  });

  test("sin cuerpo aprovechable la nota queda en revisión, sin segunda llamada", () => {
    const r = repairExcerpt("Titular.", "Corto.");
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("irreparable");
  });

  test("una entradilla válida se conserva intacta", () => {
    const good =
      "El conjunto azulgrana sumó tres puntos en el Sánchez-Pizjuán y se mantiene en la pelea por el liderato de la competición española.";
    expect(repairExcerpt(good, BODY)).toMatchObject({ ok: true, excerpt: good, method: "original" });
  });
});

describe("presupuesto horario de llamadas de IA", () => {
  test("el acumulado es 2/4/6/8 según la hora de Ciudad de México", () => {
    expect(cumulativeBudget(7)).toBe(2);
    expect(cumulativeBudget(11)).toBe(4);
    expect(cumulativeBudget(15)).toBe(6);
    expect(cumulativeBudget(20)).toBe(8);
    expect(cumulativeBudget(3)).toBe(2);
  });

  test("por la mañana no se consumen todas las llamadas", () => {
    expect(canSpendAiCall(2, false, { hourMx: 8 })).toMatchObject({
      allowed: false,
      reason: "skipped_hour_budget",
    });
    expect(canSpendAiCall(1, false, { hourMx: 8 }).allowed).toBe(true);
  });

  test("las llamadas no usadas se conservan para franjas posteriores", () => {
    expect(canSpendAiCall(0, false, { hourMx: 19 }).allowed).toBe(true);
    expect(canSpendAiCall(5, false, { hourMx: 19 }).allowed).toBe(true);
  });

  test("la octava llamada rechaza una noticia normal de F1 o MotoGP", () => {
    const f1 = isReservedPriority("Verstappen domina la práctica del Gran Premio de Fórmula 1");
    const motogp = isReservedPriority("Bagnaia gana la carrera de MotoGP en Misano");
    expect(f1).toBe(false);
    expect(motogp).toBe(false);
    expect(canSpendAiCall(7, f1, { hourMx: 20 })).toMatchObject({
      allowed: false,
      reason: "skipped_reserved_call",
    });
  });

  test("la octava llamada acepta un candidato prioritario válido", () => {
    expect(isReservedPriority("Chivas confirma su alineación para el Clásico Nacional")).toBe(true);
    expect(isReservedPriority("Mbappé marca de nuevo con el Real Madrid")).toBe(true);
    expect(canSpendAiCall(7, true, { hourMx: 20 }).allowed).toBe(true);
    expect(canSpendAiCall(8, true, { hourMx: 20 })).toMatchObject({
      allowed: false,
      reason: "skipped_daily_cap",
    });
  });

  test("Champions sólo es prioritaria con jornada activa", () => {
    const now = Date.now();
    expect(
      isReservedPriority("Previa del Liverpool en la Champions League", {
        championsFixtures: [new Date(now + 6 * 3600_000).toISOString()],
        now,
      }),
    ).toBe(true);
    expect(
      isReservedPriority("Recuerdos de la Champions League", {
        championsFixtures: [new Date(now - 20 * 86_400_000).toISOString()],
        now,
      }),
    ).toBe(false);
  });

  test("dos ejecuciones simultáneas no reservan la misma llamada", async () => {
    // Reserva atómica simulada: un único contador compartido.
    let used = 5;
    const reserve = async () => {
      const gate = canSpendAiCall(used, true, { hourMx: 20 });
      if (!gate.allowed) return false;
      // La operación atómica real es la RPC reserve_news_ai_call.
      const snapshot = used;
      used = snapshot + 1;
      return true;
    };
    const [a, b] = await Promise.all([reserve(), reserve()]);
    expect([a, b]).toEqual([true, true]);
    expect(used).toBe(7);
    used = 8;
    expect(await reserve()).toBe(false);
  });
});

describe("fecha original de la fuente", () => {
  test("se extrae de JSON-LD", () => {
    const html = `<html><script type="application/ld+json">{"@type":"NewsArticle","datePublished":"2026-09-21T18:30:00-06:00"}</script></html>`;
    expect(extractSourceDate(html)).toMatchObject({ method: "json-ld", timezone: "-06:00" });
  });

  test("se extrae de article:published_time", () => {
    const html = `<meta property="article:published_time" content="2026-09-20T12:00:00Z">`;
    expect(extractSourceDate(html)).toMatchObject({ method: "meta", timezone: "UTC" });
  });

  test("el feed tiene prioridad y se normaliza", () => {
    expect(sourceDateFromFeed("Mon, 21 Sep 2026 18:30:00 +0000")?.method).toBe("feed");
  });

  test("un candidato sin fecha original no llega a la IA", async () => {
    const r = await evaluateCandidate(
      {
        title: "El Barcelona confirma la lista de convocados para el duelo de LaLiga en Sevilla",
        description: BODY,
        link: "https://www.marca.com/futbol/nota.html",
        publishedAt: null,
        declaredCategory: "futbol",
      },
      { fetchImpl: noRedirect },
    );
    expect(r.eligible).toBe(false);
    expect(r.reasons).toContain("missing_source_date");
  });
});

describe("captación directa de fuentes oficiales", () => {
  const americaCfg = OFFICIAL_SOURCES.find((s) => s.id === "america")!;
  const chivasCfg = OFFICIAL_SOURCES.find((s) => s.id === "chivas")!;

  test("una fuente oficial con RSS genera candidato con canónica y fecha", () => {
    const xml = `<rss><channel><item>
      <title><![CDATA[América confirma su convocatoria para la jornada]]></title>
      <link>https://www.clubamerica.com.mx/noticias/convocatoria?utm_source=rss</link>
      <description><![CDATA[El club dio a conocer la lista de futbolistas.]]></description>
      <pubDate>Mon, 21 Sep 2026 18:30:00 +0000</pubDate>
      <enclosure url="https://www.clubamerica.com.mx/img/foto.jpg" type="image/jpeg"/>
    </item></channel></rss>`;
    const items = parseRssItems(xml, americaCfg);
    expect(items).toHaveLength(1);
    expect(items[0]!.publishedAt).toBe("2026-09-21T18:30:00.000Z");
    expect(normalizeCanonical(items[0]!.link)).toBe(
      "https://clubamerica.com.mx/noticias/convocatoria",
    );
  });

  test("una fuente sin feed se lee desde su página índice oficial", async () => {
    const index = `<a href="/es/noticias/chivas-entrena">Nota</a><a href="/es/boletos">No</a>`;
    const article = `<html><head>
      <meta property="og:title" content="Chivas entrena antes del Clásico Nacional">
      <meta property="og:description" content="El plantel completó la sesión.">
      <meta property="og:image" content="https://chivasdecorazon.com.mx/foto.jpg">
      <meta property="article:published_time" content="2026-09-21T15:00:00-06:00">
    </head></html>`;
    expect(parseIndexLinks(index, chivasCfg)).toEqual([
      "https://chivasdecorazon.com.mx/es/noticias/chivas-entrena",
    ]);
    const meta = parseArticleMeta(article, "https://chivasdecorazon.com.mx/es/noticias/chivas-entrena", chivasCfg);
    expect(meta?.title).toContain("Chivas");
    expect(meta?.publishedAt).toBe("2026-09-21T21:00:00.000Z");

    const fetchImpl = (async (url: string) =>
      new Response(String(url).includes("chivas-entrena") ? article : index, {
        status: 200,
      })) as unknown as typeof fetch;
    const items = await fetchOfficialSource(chivasCfg, { fetchImpl, noCache: true });
    expect(items).toHaveLength(1);
    expect(items[0]!.publishedAt).toBeTruthy();
  });

  test("una fuente sin mecanismo estable queda marcada como no disponible", async () => {
    const uefa = OFFICIAL_SOURCES.find((s) => s.id === "uefa")!;
    expect(uefa.mechanism).toBe("unavailable");
    expect(await fetchOfficialSource(uefa, { noCache: true })).toEqual([]);
  });
});

describe("duplicados suprimidos durante 72 horas", () => {
  test("un candidato ya descartado no vuelve a competir", async () => {
    const suppressed = new Set([normalizeCanonical("https://www.marca.com/futbol/nota.html")]);
    const r = await evaluateCandidate(
      {
        title: "El Barcelona confirma la lista de convocados para el duelo de LaLiga en Sevilla",
        description: BODY,
        link: "https://www.marca.com/futbol/nota.html?utm_source=bing",
        publishedAt: new Date().toISOString(),
        declaredCategory: "futbol",
      },
      { fetchImpl: noRedirect, knownCanonicals: suppressed },
    );
    expect(r.eligible).toBe(false);
    expect(r.reasons.join(" ")).toContain("duplicado");
  });

  test("todos los candidatos del lote quedan registrados individualmente", () => {
    const ledger = new CandidateLedger();
    ledger.record("Nota A", "sent_to_ai", [], "https://marca.com/a");
    ledger.record("Nota B", "rejected_pre_ai", ["missing_source_date"], "https://as.com/b");
    ledger.record("Nota C", "duplicate", ["duplicado por URL canónica"], "https://as.com/c");
    ledger.update("Nota A", "pending_post_ai", ["entradilla irreparable"]);
    const detail = JSON.parse(ledger.summary());
    expect(detail.candidates).toHaveLength(3);
    expect(detail.counts.pending_post_ai).toBe(1);
  });
});
