import { test, expect } from "bun:test";
import { encode, decode } from "jpeg-js";
import { downloadYoutubeThumbnail, youtubeThumbnailSources, storeCorrespondentThumbnail } from "../src/lib/correspondent-thumbnail.server";

const short = "https://www.youtube.com/shorts/mu-tIi_fzHs";
const watch = "https://www.youtube.com/watch?v=mu-tIi_fzHs";
const jpeg = (width: number, height: number) =>
  encode({ width, height, data: Buffer.alloc(width * height * 4, 100) }, 80).data;
const image = (bytes: Uint8Array) => new Response(new Uint8Array(bytes), {
  headers: { "content-type": "image/jpeg" },
});

test("Shorts and conventional videos resolve to the same exact official image candidates", () => {
  expect(youtubeThumbnailSources(short)).toEqual(youtubeThumbnailSources(watch));
  expect(youtubeThumbnailSources(short)).toEqual([
    "https://i.ytimg.com/vi/mu-tIi_fzHs/maxresdefault.jpg",
    "https://i.ytimg.com/vi/mu-tIi_fzHs/hqdefault.jpg",
  ]);
  for (const bad of [
    "https://youtube.com.evil.invalid/shorts/mu-tIi_fzHs",
    "https://www.youtube.com/shorts/invalid",
    "http://youtube.com/shorts/mu-tIi_fzHs",
    "https://www.tiktok.com/@test/video/123",
    "https://me@youtube.com/watch?v=mu-tIi_fzHs",
  ]) expect(youtubeThumbnailSources(bad)).toEqual([]);
});

test("HD placeholder falls back to a valid JPEG of the same video", async () => {
  const requests: string[] = [];
  const result = await downloadYoutubeThumbnail(short, (async (url, init) => {
    expect(init?.redirect).toBe("error");
    requests.push(String(url));
    return image(requests.length === 1 ? jpeg(120, 90) : jpeg(480, 360));
  }) as typeof fetch);
  expect(requests).toHaveLength(2);
  expect(result?.source).toBe(requests[1]);
  expect(decode(result!.bytes).width).toBe(480);
});

test("Unavailable, invalid or oversized thumbnails do not create a cover", async () => {
  for (const make of [
    () => new Response(null, { status: 404 }),
    () => image(new Uint8Array([1, 2, 3])),
    () => new Response("x", { headers: { "content-type": "image/jpeg", "content-length": "6000000" } }),
    () => new Response("html", { headers: { "content-type": "text/html" } }),
  ]) expect(await downloadYoutubeThumbnail(short, (async () => make()) as typeof fetch)).toBeNull();
});

const fixture = (overrides: Record<string, unknown> = {}, attach = true) => {
  const events: string[] = [];
  const rpcCalls: any[] = [];
  const row = {
    id: "story", author_id: "owner", created_by: "admin", video_url: short, image_url: null,
    bureau_stories: {kind: "Vídeo", poster: null, stream: null}, ...overrides,
  };
  const query = {
    select() { return this; }, eq() { return this; }, in() { return this; },
    async maybeSingle() { return { data: row, error: null }; },
  };
  const db = {
    from() { return query; },
    storage: { from(name: string) {
      expect(name).toBe("dispatch-media");
      return {
        async upload(path: string) { expect(path.startsWith("owner/")).toBe(true); events.push("upload"); return {}; },
        async remove() { events.push("remove"); },
      };
    }},
    async rpc(name: string, args: any) { expect(name).toBe("attach_correspondent_thumbnail"); events.push("attach"); rpcCalls.push(args); return {data: attach}; },
  };
  return { db, events, rpcCalls };
};

test("Existing manual cover and live stories never fetch or overwrite an image", async () => {
  for (const row of [
    {image_url: "/api/public/media/manual"},
    {bureau_stories: {kind: "Vídeo", poster: "manual", stream: null}},
    {bureau_stories: {kind: "Directo", poster: null, stream: "En vivo"}},
  ]) {
    const f = fixture(row);
    expect(await storeCorrespondentThumbnail(f.db, "story", (async () => { throw Error("must not fetch"); }) as typeof fetch)).toBe("skipped");
    expect(f.events).toEqual([]);
  }
});

test("Atomic attachment receives the specific video and private object, and cleans up on conflict", async () => {
  for (const attach of [true, false]) {
    const f = fixture({}, attach);
    const outcome = await storeCorrespondentThumbnail(f.db, "story", (async () => image(jpeg(480, 360))) as typeof fetch);
    expect(outcome).toBe(attach ? "stored" : "skipped");
    expect(f.events).toEqual(attach ? ["upload", "attach"] : ["upload", "attach", "remove"]);
    expect(f.rpcCalls[0].p_video).toBe(short);
    expect(f.rpcCalls[0].p_owner).toBe("owner");
  }
});
