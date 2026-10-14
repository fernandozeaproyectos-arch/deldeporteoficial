import { describe, expect, test } from "bun:test";
import { casualTeam, mentionedPlayer, standingFacts } from "../src/lib/chat-ambient-language";

describe("chat context", () => {
  test("uses requested short team names", () => {
    expect(casualTeam("FC Barcelona", () => 0)).toBe("Barca");
    expect(casualTeam("Atletico Madrid")).toBe("Atleti");
    expect(casualTeam("Los Angeles FC")).toBe("LA");
  });
  test("player cheers require that player in the current context", () => {
    expect(mentionedPlayer("Lamine Yamal habla del partido")).toBe("Yamal");
    expect(mentionedPlayer("Mbappé habla del partido")).toBe("Mbape");
    expect(mentionedPlayer("Chivas anuncia convocatoria")).toBeNull();
  });
  test("positions reflect supplied ranks, not assumed leadership", () => {
    const now = Date.parse("2026-10-14T03:00:00Z");
    expect(standingFacts([{ updated_at: "2026-10-14T02:00:00Z", rows: [
      { team_name: "Club América", rank: 4, points: 22 },
      { team_name: "FC Barcelona", rank: 1, points: 25 },
    ] }], now)).toEqual([{ team: "Club América", rank: 4, points: 22 }, { team: "FC Barcelona", rank: 1, points: 25 }]);
  });
  test("never uses stale or malformed standings", () => {
    const now = Date.parse("2026-10-14T03:00:00Z");
    expect(standingFacts([{ updated_at: "2026-10-12T02:00:00Z", rows: [{ team_name: "América", rank: 1, points: 20 }] }], now)).toEqual([]);
    expect(standingFacts([{ updated_at: "invalid", rows: [] }, { updated_at: "2026-10-14T02:00:00Z", rows: [{ team_name: "América", rank: 0, points: 20 }] }], now)).toEqual([]);
  });
});