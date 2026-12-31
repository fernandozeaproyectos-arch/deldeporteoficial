import { describe, expect, test } from "bun:test";
import { STORY_MAX_S, wanted } from "@/lib/social/studio.server";
import { igSingleBody } from "@/lib/social/core";

describe("reels también en historias", () => {
  test("la historia se programa si el vídeo cabe en ella", () => {
    expect(wanted({ kind: "story" }, { duration: 45 })).toBe(true);
    expect(wanted({ kind: "story" }, { duration: STORY_MAX_S })).toBe(true);
    expect(wanted({ kind: "story" }, { duration: 61 })).toBe(false);
    // Sin duración conocida se intenta: Instagram avisará si no la acepta.
    expect(wanted({ kind: "story" }, { duration: null })).toBe(true);
  });

  test("el reel y TikTok no dependen de la duración", () => {
    expect(wanted({ kind: "reel" }, { duration: 300 })).toBe(true);
    expect(wanted({ kind: "tiktok_video" }, { duration: 300 })).toBe(true);
  });

  test("la historia se crea como STORIES con el mismo vídeo", () => {
    expect(igSingleBody("story", "https://x/v.mp4", "video", "texto", {})).toEqual({ media_type: "STORIES", video_url: "https://x/v.mp4" });
  });
});
