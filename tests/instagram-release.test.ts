import { expect, test } from "bun:test";
import { publishToInstagram } from "../src/lib/instagram.server";

for (const [code, subcode, retry] of [
  [9007, 0, true],
  [400, 2207027, true],
  [190, 0, false],
  [429, 0, false],
] as const) {
  test("Meta simulated feed response " + code + " / " + subcode, async () => {
    const network = globalThis.fetch;
    const timer = globalThis.setTimeout;
    let creates = 0,
      attempts = 0;
    try {
      globalThis.setTimeout = ((fn: () => void) => {
        queueMicrotask(fn);
        return 1;
      }) as any;
      globalThis.fetch = (async (input: string) => {
        const path = new URL(input).pathname.split("/").at(-1);
        if (path === "media") {
          creates++;
          return Response.json({ id: "test-container" });
        }
        if (path === "test-container") return Response.json({ status_code: "FINISHED" });
        if (path !== "media_publish") throw Error("Unexpected request");
        if (++attempts === 1)
          return Response.json(
            { error: { code, error_subcode: subcode, message: "private body" } },
            { status: 400 },
          );
        return Response.json({ id: "test-post" });
      }) as typeof fetch;
      const result = publishToInstagram("fixture", "https://example.invalid/cover.jpg", "fixture", {
        story: false,
      });
      if (retry) expect(await result).toBe("test-post");
      else
        expect(await result.catch((e) => e.message)).toBe("IG me/media_publish 400 code=" + code);
      expect(creates).toBe(1);
      expect(attempts).toBe(retry ? 2 : 1);
    } finally {
      globalThis.fetch = network;
      globalThis.setTimeout = timer;
    }
  });
}
