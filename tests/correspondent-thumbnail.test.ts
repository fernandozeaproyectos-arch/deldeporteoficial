import { test, expect } from "bun:test";
import { encode, decode } from "jpeg-js";
import { encode as encodePng } from "fast-png";
import { downloadTikTokThumbnail, tiktokThumbnailUrl, downloadYoutubeThumbnail, youtubeThumbnailSources, storeCorrespondentThumbnail } from "../src/lib/correspondent-thumbnail.server";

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

const tik = "https://www.tiktok.com/@corresponsal/video/123456789";
const cdn = "https://p16-sign.tiktokcdn-us.com/cover.jpeg?signature=test";
const metadata = (value: unknown) => new Response(JSON.stringify(value), {headers: {"content-type": "application/json"}});
const tiktokMeta = (thumbnail_url: unknown) => ({provider_name:"TikTok",type:"video",thumbnail_url});
test("TikTok official metadata is verified and portrait thumbnail is stored with stable provenance", async () => {
  const requests: string[] = [];
  const fetcher = (async (url, init) => {
    expect(init?.redirect).toBe("error");
    requests.push(String(url));
    return requests.length === 1 ? metadata(tiktokMeta(cdn)) : image(jpeg(240, 426));
  }) as typeof fetch;
  const f = fixture({video_url: tik});
  expect(await storeCorrespondentThumbnail(f.db,"story",fetcher)).toBe("stored");
  expect(requests).toEqual(["https://www.tiktok.com/oembed?url="+encodeURIComponent(tik),cdn]);
  expect(f.rpcCalls[0].p_source).toBe(tik);
  expect(f.events).toEqual(["upload","attach"]);
});
test("TikTok metadata with no thumbnail, unofficial URL, or non-video never downloads an image", async () => {
  for (const value of [tiktokMeta(undefined),tiktokMeta("https://tiktokcdn.com.evil.invalid/a.jpg"),
    tiktokMeta("https://user@p16.tiktokcdn.com/a.jpg"),tiktokMeta("http://p16.tiktokcdn.com/a.jpg"),
    tiktokMeta("https://127.0.0.1/a.jpg"),{...tiktokMeta(cdn),type:"rich"}]) {
    let calls=0;
    expect(await downloadTikTokThumbnail(tik,(async () => {calls++;return metadata(value);}) as typeof fetch)).toBeNull();
    expect(calls).toBe(1);
  }
  expect(tiktokThumbnailUrl(cdn)).toBe(cdn);
  const f=fixture({video_url:tik});
  expect(await storeCorrespondentThumbnail(f.db,"story",(async()=>metadata(tiktokMeta(undefined))) as typeof fetch)).toBe("unavailable");
  expect(f.rpcCalls[0].p_file).toBeNull();
  expect(f.events).toEqual(["attach"]);
});
test("TikTok invalid JPEG and live URLs are not stored", async () => {
  let calls=0;
  expect(await downloadTikTokThumbnail(tik,(async()=>++calls===1?metadata(tiktokMeta(cdn)):image(new Uint8Array([1,2,3]))) as typeof fetch)).toBeNull();
  expect(await downloadTikTokThumbnail("https://www.tiktok.com/@corresponsal/live",(async()=>{throw Error("must not fetch");}) as typeof fetch)).toBeNull();
});

test("TikTok accepts verified JPEG bytes with a generic CDN MIME and converts a bounded RGB PNG", async () => {
  for (const [bytes, mime] of [
    [jpeg(240, 426), "application/octet-stream"],
    [encodePng({width: 240, height: 426, channels: 3, depth: 8, data: new Uint8Array(240 * 426 * 3).fill(95)}), "image/png"],
  ] as const) {
    let calls = 0;
    const thumbnail = await downloadTikTokThumbnail(tik, (async () =>
      ++calls === 1 ? metadata(tiktokMeta(cdn)) : new Response(new Uint8Array(bytes), {headers: {"content-type": mime}})
    ) as typeof fetch);
    expect(thumbnail?.source).toBe(tik);
    expect(decode(thumbnail!.bytes).width).toBe(240);
  }
});
test("TikTok rejects an HTML MIME even if it contains JPEG bytes and rejects CDN lookalikes", async () => {
  let calls = 0;
  expect(await downloadTikTokThumbnail(tik, (async () => ++calls === 1
    ? metadata(tiktokMeta(cdn))
    : new Response(new Uint8Array(jpeg(240, 426)), {headers: {"content-type": "text/html"}})) as typeof fetch)).toBeNull();
  expect(tiktokThumbnailUrl("https://tiktokcdn.com.evil.invalid/cover.jpg")).toBeNull();
  expect(tiktokThumbnailUrl("https://tiktokcdn.com/cover.jpg")).toBe("https://tiktokcdn.com/cover.jpg");
});
