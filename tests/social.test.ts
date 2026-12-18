import { expect, test } from "bun:test";
import {
  cleanHandles,
  igCarouselBody,
  igCarouselItem,
  igMediaMetrics,
  igSingleBody,
  isStale,
  needsRefresh,
  parseMetricList,
  parseSeries,
  safeError,
  tiktokChunkPlan,
  tiktokChunkRange,
  tiktokCommercialLabel,
  tiktokPhotoBody,
  tiktokPublicId,
  tiktokVideoPostInfo,
  validateDraft,
  type MediaRef,
} from "../src/lib/social/core";

const video: MediaRef = { bucket: "social-media", path: "u/v.mp4", type: "video" };
const photo: MediaRef = { bucket: "social-media", path: "u/p.jpg", type: "image" };
const webp: MediaRef = { bucket: "social-media", path: "u/p.webp", type: "image" };

test("un reel necesita exactamente un vídeo", () => {
  expect(validateDraft({ kind: "reel", caption: "", media: [video], options: {} })).toEqual([]);
  expect(validateDraft({ kind: "reel", caption: "", media: [photo], options: {} })).not.toEqual([]);
  expect(
    validateDraft({ kind: "reel", caption: "", media: [video, video], options: {} }),
  ).not.toEqual([]);
});

test("Instagram rechaza WEBP y más de 30 hashtags", () => {
  expect(validateDraft({ kind: "image", caption: "", media: [webp], options: {} })).toContain(
    "Instagram solo acepta fotos JPEG",
  );
  const tags = Array.from({ length: 31 }, (_, i) => `#t${i}`).join(" ");
  expect(
    validateDraft({ kind: "image", caption: tags, media: [photo], options: {} }).join(),
  ).toContain("30 hashtags");
});

test("un carrusel lleva de 2 a 10 archivos y admite vídeo", () => {
  expect(validateDraft({ kind: "carousel", caption: "", media: [photo], options: {} })).not.toEqual(
    [],
  );
  expect(
    validateDraft({ kind: "carousel", caption: "", media: [photo, video], options: {} }),
  ).toEqual([]);
  expect(
    validateDraft({ kind: "carousel", caption: "", media: Array(11).fill(photo), options: {} }),
  ).not.toEqual([]);
});

test("TikTok exige elegir privacidad al publicar directamente, pero no al enviar a borradores", () => {
  expect(
    validateDraft({
      kind: "tiktok_video",
      caption: "",
      media: [video],
      options: { mode: "direct" },
    }).join(),
  ).toContain("quién puede ver");
  expect(
    validateDraft({
      kind: "tiktok_video",
      caption: "",
      media: [video],
      options: { mode: "inbox" },
    }),
  ).toEqual([]);
  expect(
    validateDraft({
      kind: "tiktok_video",
      caption: "",
      media: [video],
      options: { privacy: "PUBLIC_TO_EVERYONE" },
    }),
  ).toEqual([]);
});

test("el contenido de marca de TikTok no puede ser «Solo yo»", () => {
  const errors = validateDraft({
    kind: "tiktok_video",
    caption: "",
    media: [video],
    options: { privacy: "SELF_ONLY", brandedContent: true },
  });
  expect(errors.join()).toContain("Solo yo");
  expect(tiktokCommercialLabel({ brandedContent: true })).toContain("Colaboración pagada");
  expect(tiktokCommercialLabel({ brandOrganic: true })).toContain("Contenido promocional");
  expect(tiktokCommercialLabel({})).toBeNull();
});

test("las fotos de TikTok no admiten vídeos", () => {
  expect(
    validateDraft({
      kind: "tiktok_photo",
      caption: "",
      media: [photo, video],
      options: { privacy: "SELF_ONLY" },
    }),
  ).not.toEqual([]);
  expect(
    validateDraft({
      kind: "tiktok_photo",
      caption: "",
      media: [photo, webp],
      options: { privacy: "SELF_ONLY" },
    }),
  ).toEqual([]);
});

test("cuerpos de contenedor de Instagram", () => {
  expect(
    igSingleBody("reel", "https://x/v.mp4", "video", "Hola", {
      thumbOffsetMs: 1500,
      collaborators: ["@elkelbys"],
    }),
  ).toEqual({
    media_type: "REELS",
    video_url: "https://x/v.mp4",
    caption: "Hola",
    share_to_feed: true,
    thumb_offset: 1500,
    collaborators: ["elkelbys"],
  });
  // Las historias no llevan texto ni colaboradores.
  expect(
    igSingleBody("story", "https://x/p.jpg", "image", "Hola", { collaborators: ["a"] }),
  ).toEqual({
    media_type: "STORIES",
    image_url: "https://x/p.jpg",
  });
  expect(igSingleBody("image", "https://x/p.jpg", "image", "T", { altText: " alt " })).toEqual({
    image_url: "https://x/p.jpg",
    caption: "T",
    alt_text: "alt",
  });
  expect(igCarouselItem("https://x/v.mp4", "video")).toEqual({
    media_type: "VIDEO",
    video_url: "https://x/v.mp4",
    is_carousel_item: true,
  });
  expect(igCarouselBody(["1", "2"], "C", {})).toEqual({
    media_type: "CAROUSEL",
    children: "1,2",
    caption: "C",
  });
});

test("los colaboradores se limpian y se limitan a tres", () => {
  expect(cleanHandles(["@a", " b ", "c d", "d", "e"])).toEqual(["a", "b", "d"]);
});

test("métricas por tipo de publicación", () => {
  expect(igMediaMetrics("REELS")[1]).toContain("ig_reels_avg_watch_time");
  expect(igMediaMetrics("STORY")[0]).not.toContain("likes");
  expect(
    parseMetricList({
      data: [
        { name: "views", values: [{ value: 120 }] },
        { name: "reach", total_value: { value: 80 } },
        { name: "bad" },
      ],
    }),
  ).toEqual({ views: 120, reach: 80 });
  expect(
    parseSeries(
      { data: [{ name: "reach", values: [{ value: 3, end_time: "2026-12-17T08:00:00+0000" }] }] },
      "reach",
    ),
  ).toEqual([{ day: "2026-12-17", value: 3 }]);
});

test("fragmentos de TikTok entre 5 y 64 MB; el último lleva el resto", () => {
  const MB = 1024 * 1024;
  expect(tiktokChunkPlan(3 * MB)).toEqual({ chunkSize: 3 * MB, total: 1 });
  const size = 105 * MB + 123;
  const plan = tiktokChunkPlan(size);
  expect(plan).toEqual({ chunkSize: 10 * MB, total: 10 });
  const last = tiktokChunkRange(size, plan.total - 1);
  expect(last.end).toBe(size - 1);
  expect(last.end - last.start + 1).toBeGreaterThanOrEqual(5 * MB);
  expect(last.end - last.start + 1).toBeLessThanOrEqual(64 * MB);
  // Los rangos son contiguos y cubren todo el archivo.
  let next = 0;
  for (let i = 0; i < plan.total; i++) {
    const r = tiktokChunkRange(size, i);
    expect(r.start).toBe(next);
    next = r.end + 1;
  }
  expect(next).toBe(size);
  expect(() => tiktokChunkRange(size, plan.total)).toThrow();
});

test("cuerpos de TikTok", () => {
  expect(
    tiktokVideoPostInfo("Golazo", {
      privacy: "PUBLIC_TO_EVERYONE",
      allowComment: true,
      coverMs: 1200,
    }),
  ).toEqual({
    title: "Golazo",
    privacy_level: "PUBLIC_TO_EVERYONE",
    disable_comment: false,
    disable_duet: true,
    disable_stitch: true,
    brand_content_toggle: false,
    brand_organic_toggle: false,
    is_aigc: false,
    video_cover_timestamp_ms: 1200,
  });
  const inbox = tiktokPhotoBody(["https://a/1.jpg"], "desc", { mode: "inbox", photoTitle: "t" });
  expect(inbox.post_mode).toBe("MEDIA_UPLOAD");
  expect(inbox.post_info).toEqual({ title: "t", description: "desc" });
  const direct = tiktokPhotoBody(["https://a/1.jpg"], "d", { privacy: "SELF_ONLY" });
  expect(direct.post_mode).toBe("DIRECT_POST");
  expect(direct.post_info.privacy_level).toBe("SELF_ONLY");
  expect(direct.source_info).toEqual({
    source: "PULL_FROM_URL",
    photo_cover_index: 0,
    photo_images: ["https://a/1.jpg"],
  });
});

test("el identificador público de TikTok no pierde precisión", () => {
  expect(tiktokPublicId('{"data":{"publicaly_available_post_id":[7451234567890123456]}}')).toBe(
    "7451234567890123456",
  );
  expect(tiktokPublicId('{"data":{"publicaly_available_post_id":[]}}')).toBeNull();
});

test("los errores no filtran tokens", () => {
  expect(safeError("fallo access_token=IGAAsecreto&x=1")).toBe("fallo access_token=***&x=1");
  expect(safeError(new Error("Bearer act.abc123"))).toBe("Bearer ***");
});

test("caché y renovación de tokens", () => {
  const now = Date.parse("2026-12-18T12:00:00Z");
  expect(isStale(null, now)).toBe(true);
  expect(isStale(new Date(now - 60_000).toISOString(), now)).toBe(false);
  expect(isStale(new Date(now - 11 * 60_000).toISOString(), now)).toBe(true);
  expect(needsRefresh("tiktok", new Date(now + 5 * 60_000).toISOString(), now)).toBe(true);
  expect(needsRefresh("tiktok", new Date(now + 3600_000).toISOString(), now)).toBe(false);
  expect(needsRefresh("instagram", new Date(now + 20 * 86400_000).toISOString(), now)).toBe(false);
  expect(needsRefresh("instagram", new Date(now + 10 * 86400_000).toISOString(), now)).toBe(true);
});
