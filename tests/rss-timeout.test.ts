import { expect, test } from "bun:test";
import { rssCycleWindow, needsRssSearchFallback } from "../src/lib/rss-cycle-budget";
import { fetchOfficialSource } from "../src/lib/official-feeds.server";

test("RSS directo no espera búsquedas extra para empezar a redactar", () => {
  expect(needsRssSearchFallback(1, true)).toBe(false);
  expect(needsRssSearchFallback(0, true)).toBe(true);
  expect(needsRssSearchFallback(0, false)).toBe(false);
});

test("el ciclo reserva tiempo para guardar una nota completa y cerrar el registro", () => {
  let time = 1000;
  const window = rssCycleWindow(() => time);
  expect(window.discoveryOpen()).toBe(true);
  time += 35_000;
  expect(window.discoveryOpen()).toBe(false);
  expect(window.articleCanStart()).toBe(true);
  time += 50_000;
  expect(window.articleCanStart()).toBe(false);
});

test("las páginas de un índice se leen juntas y no acumulan cuatro esperas", async () => {
  let inFlight = 0;
  let peak = 0;
  const fetchImpl = (async (url: string) => {
    if (url.endsWith("/noticias"))
      return new Response(
        '<a href="/nota/uno">Uno</a><a href="/nota/dos">Dos</a><a href="/nota/tres">Tres</a>',
      );
    inFlight++;
    peak = Math.max(peak, inFlight);
    await new Promise((resolve) => setTimeout(resolve, 5));
    inFlight--;
    return new Response("<html><title>Noticia deportiva</title></html>");
  }) as typeof fetch;
  await fetchOfficialSource(
    {
      id: "test-parallel-index",
      name: "Prueba",
      host: "medio.example",
      mechanism: "index",
      url: "https://medio.example/noticias",
      articlePattern: /\/nota\//,
    },
    { fetchImpl, noCache: true },
  );
  expect(peak).toBe(3);
});

test("la cancelación de captación llega al fetch y termina sin esperar doce segundos", async () => {
  const controller = new AbortController();
  let observedSignal: AbortSignal | undefined;
  const fetchImpl = (async (_url: string, init?: RequestInit) => {
    observedSignal = init?.signal ?? undefined;
    return new Promise<Response>((_resolve, reject) => {
      observedSignal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      controller.abort();
    });
  }) as typeof fetch;
  const result = await fetchOfficialSource(
    {
      id: "test-aborted-feed",
      name: "Prueba",
      host: "medio.example",
      mechanism: "rss",
      url: "https://medio.example/feed",
    },
    { fetchImpl, noCache: true, signal: controller.signal },
  );
  expect(observedSignal?.aborted).toBe(true);
  expect(result).toEqual([]);
});
