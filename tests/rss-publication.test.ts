import { describe, expect, test } from "bun:test";
import { rssRoom, rssDayStart, RSS_DAILY_TARGET, RSS_MAX_PER_CYCLE } from "../src/lib/rss-publication";

describe("RSS publication without AI", () => {
  test("targets 80 daily, with enough capacity across 48 half-hour cycles", () => {
    expect(RSS_DAILY_TARGET).toBe(80);
    expect(RSS_MAX_PER_CYCLE * 48).toBeGreaterThanOrEqual(80);
    expect(rssRoom(79)).toBe(3);
    expect(rssRoom(86)).toBe(0);
  });
  test("retains six extra priority places after 80 general publications", () => {
    expect(rssRoom(80)).toBe(3);
    expect(rssRoom(85)).toBe(1);
  });
  test("counts publications by the Mexico editorial day", () => {
    expect(rssDayStart(new Date("2026-11-07T01:05:00Z"))).toBe("2026-11-06T06:00:00.000Z");
    expect(rssDayStart(new Date("2026-11-07T06:00:00Z"))).toBe("2026-11-07T06:00:00.000Z");
  });
});