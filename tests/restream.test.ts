import { expect, test } from "bun:test";
import { mergeLives } from "../src/lib/restream.server";
import { readFileSync as readSrc } from "node:fs";

test("varias cuentas de Restream: el perfil sale una sola vez con YouTube de una y TikTok de otra", () => {
  const out = mergeLives([
    { bureau: "el-kelbys", title: "", youtube_url: null, tiktok_url: "https://www.tiktok.com/@k/live", started_at: "2026-12-29T20:01:00Z" },
    { bureau: "el-kelbys", title: "Valdebebas", youtube_url: "https://www.youtube.com/watch?v=abcdefghijk", tiktok_url: null, started_at: "2026-12-29T20:00:00Z" },
    { bureau: "otro", title: "X", youtube_url: null, tiktok_url: null, started_at: "2026-12-29T19:00:00Z" },
  ]);
  expect(out).toHaveLength(2);
  const k = out.find((l) => l.bureau === "el-kelbys")!;
  expect(k.title).toBe("Valdebebas");
  expect(k.youtube_url).toContain("youtube.com");
  expect(k.tiktok_url).toContain("tiktok.com");
});

test("hasta 3 cuentas por perfil, con migración reversible", () => {
  const sql = readSrc("supabase/migrations/20261229000200_restream_slots.sql", "utf8");
  expect(sql).toContain("check (slot between 1 and 3)");
  expect(sql).toContain("primary key (bureau, slot)");
  expect(sql).toContain("-- Reversión");
});

test("bandeja de chat: la página pública y el panel muestran los chats de todas las cuentas", () => {
  const page = readSrc("src/routes/directo.$slug.tsx", "utf8");
  const panel = readSrc("src/routes/_authenticated/mi-directo.tsx", "utf8");
  const srv = readSrc("src/lib/restream.server.ts", "utf8");
  expect(page).toContain("<LiveChatTray");
  expect(panel).toContain("<LiveChatTray");
  expect(srv).toMatch(/export async function webchats[\s\S]*chat\\.restream\\.io/);
});

test("app móvil: la API pública de directos no expone tokens ni claves", () => {
  const route = readSrc("src/routes/api/public/live/correspondents.ts", "utf8");
  const srv = readSrc("src/lib/restream.server.ts", "utf8");
  const from = srv.indexOf("export async function liveCorrespondents");
  const fn = srv.slice(from, srv.indexOf("\nexport ", from + 10));
  expect(route).toContain("liveCorrespondents");
  expect(fn).not.toMatch(/access_token|refresh_token|stream_?key/i);
});

test("app móvil: la clave de emisión solo se entrega con sesión y sin caché", () => {
  const route = readSrc("src/routes/api/app/directo.ts", "utf8");
  const srv = readSrc("src/lib/restream.server.ts", "utf8");
  expect(route).toContain("auth.getUser(token)");
  expect(route).toContain('eq("account", userId)');
  expect(route).toContain("no-store, private");
  expect(route).not.toMatch(/console\.(log|info)/);
  expect(srv).toContain('"/v2/user/streamKey"');
});

test("estudio web: emite por WHIP y la dirección solo la ve su perfil o administración", () => {
  const whip = readSrc("src/lib/whip.ts", "utf8");
  const fns = readSrc("src/lib/restream.functions.ts", "utf8");
  const panel = readSrc("src/routes/_authenticated/mi-directo.tsx", "utf8");
  expect(whip).toContain('"Content-Type": "application/sdp"');
  expect(whip).toContain('direction: "sendonly"');
  expect(fns).toMatch(/export const webStudioUrl[\s\S]*allowed\(a, data\.bureau\)/);
  expect(fns).toMatch(/export const saveWebStudio[\s\S]*if \(!a\.admin\) throw/);
  expect(fns).toMatch(/studio = Object\.fromEntries[\s\S]*!!\(await r\.whipUrl/);
  expect(panel).toContain("<WebStudio");
});

test("Mi directo: se emite desde la app (QR y descarga) con el chat al lado", () => {
  const panel = readSrc("src/routes/_authenticated/mi-directo.tsx", "utf8");
  const server = readSrc("src/server.ts", "utf8");
  expect(panel).toContain("function AppCard");
  expect(panel).toContain("raw/apk/DelDeporte.apk");
  expect(panel).not.toContain("function EmbeddedStudio");
  expect(panel).not.toContain("Falta configurar el servidor de emisión");
  expect(server).toContain('camera=(self "https://studio.restream.io")');
  expect(server).toContain('"geolocation=(), microphone=(), camera=(), payment=()"');
});

test("directo por RTMP sin enlace de vídeo: se muestra el directo del canal de YouTube", async () => {
  const { youtubeEmbed, youtubeChannelId } = await import("../src/lib/restream");
  const ch = "https://www.youtube.com/channel/UC1234567890abcdefghijkl";
  expect(youtubeChannelId(ch)).toBe("UC1234567890abcdefghijkl");
  expect(youtubeEmbed(ch)).toBe(
    "https://www.youtube.com/embed/live_stream?channel=UC1234567890abcdefghijkl&autoplay=1&mute=1&playsinline=1",
  );
  expect(youtubeEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toContain("/embed/dQw4w9WgXcQ?");
  expect(youtubeEmbed(null)).toBeNull();
  expect(youtubeEmbed("https://evil-youtube.com/channel/UC1234567890abcdefghijkl")).toBeNull();
  expect(youtubeEmbed("https://evil.com/channel/UC1234567890abcdefghijkl")).toBeNull();
});
