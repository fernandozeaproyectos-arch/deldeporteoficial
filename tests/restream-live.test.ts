import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { pickLive, safePlatformUrl, youtubeId } from "../src/lib/restream";

describe("Restream: detección del directo", () => {
  it("toma el directo en curso con sus enlaces de YouTube y TikTok", () => {
    const live = pickLive([
      {
        id: "abc",
        status: "in-progress",
        title: "Previa en el Bernabéu",
        startedAt: 1_800_000_000,
        destinations: [
          { streamingPlatformId: 5, externalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
          { streamingPlatformId: 67, externalUrl: "https://www.tiktok.com/@elkelbys/live" },
        ],
      },
    ]);
    expect(live?.eventId).toBe("abc");
    expect(live?.youtubeUrl).toContain("dQw4w9WgXcQ");
    expect(live?.tiktokUrl).toContain("tiktok.com");
    expect(live?.startedAt).toBe(new Date(1_800_000_000_000).toISOString());
  });

  it("ignora grabaciones sin emisión y eventos terminados", () => {
    expect(
      pickLive([
        { id: "a", isRecordOnly: true },
        { id: "b", status: "finished" },
      ]),
    ).toBeNull();
    expect(pickLive([])).toBeNull();
  });

  it("solo acepta enlaces https de YouTube y TikTok", () => {
    expect(safePlatformUrl("https://evil.example/watch?v=x", "youtube")).toBeNull();
    expect(safePlatformUrl("javascript:alert(1)", "tiktok")).toBeNull();
    expect(safePlatformUrl("http://www.youtube.com/watch?v=dQw4w9WgXcQ", "youtube")).toBeNull();
    expect(safePlatformUrl("https://m.youtube.com/watch?v=dQw4w9WgXcQ", "youtube")).not.toBeNull();
  });

  it("saca el id de vídeo de los enlaces de YouTube", () => {
    expect(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://www.youtube.com/live/dQw4w9WgXcQ?si=x")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://www.youtube.com/@kelbys7")).toBeNull();
  });
});

describe("Restream: seguridad", () => {
  const migration = readFileSync("supabase/migrations/20261228000200_restream_live.sql", "utf8");
  const fns = readFileSync("src/lib/restream.functions.ts", "utf8");
  const server = readFileSync("src/lib/restream.server.ts", "utf8");

  it("las tablas con tokens son solo del servidor", () => {
    expect(migration).toContain("enable row level security");
    expect(migration).toMatch(
      /revoke all on public\.restream_connections[^;]*from public, anon, authenticated/,
    );
  });

  it("el estado del panel y la página pública nunca devuelven tokens", () => {
    expect(server).toMatch(/select\("bureau,slot,label,username,checked_at,updated_at"\)/);
    expect(fns).not.toMatch(/access_token|refresh_token/);
  });

  it("cada corresponsal solo gestiona su propio perfil", () => {
    expect(fns).toContain('q.eq("account", ctx.userId)');
    expect(fns.match(/allowed\(a, data\.bureau\)/g)?.length).toBe(2);
  });

  it("el estado de OAuth es de un solo uso y caduca", () => {
    expect(server).toContain('.from("restream_oauth_states")\n    .delete()');
    expect(server).toContain("600_000");
  });
});
