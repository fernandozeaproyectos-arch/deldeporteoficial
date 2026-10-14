import { describe, expect, test } from "bun:test";
import { casualTeam, mentionedPlayer, standingFacts, scoreReaction, chatPriority, teamChant } from "../src/lib/chat-ambient-language";

describe("chat context", () => {
  test("uses requested short team names", () => {
    expect(casualTeam("FC Barcelona", () => 0)).toBe("Barca");
    expect(casualTeam("Atletico Madrid")).toBe("Atleti");
    expect(casualTeam("Los Angeles FC")).toBe("LA");
    expect(casualTeam("Real Madrid", () => 0)).toBe("Madrid");
    expect(casualTeam("Real Madrid", () => 0.9)).toBe("el Real");
    expect(casualTeam("Atlético de Madrid")).toBe("Atleti");
  });
  test("player cheers require that player in the current context", () => {
    expect(mentionedPlayer("Lamine Yamal habla del partido")).toBe("Yamal");
    expect(mentionedPlayer("Mbappé habla del partido")).toBe("Mbape");
    expect(mentionedPlayer("Chivas anuncia convocatoria")).toBeNull();
  });
  test("positions reflect supplied ranks, not assumed leadership", () => {
    const now = Date.parse("2026-10-14T03:00:00Z");
    expect(standingFacts([{ updated_at: "2026-10-14T02:00:00Z", rows: [
      { team: "Club América", rank: 4, points: 22 },
      { team: "FC Barcelona", rank: 1, points: 25 },
    ] }], now)).toEqual([{ team: "Club América", rank: 4, points: 22 }, { team: "FC Barcelona", rank: 1, points: 25 }]);
  });
  test("never uses stale or malformed standings", () => {
    const now = Date.parse("2026-10-14T03:00:00Z");
    expect(standingFacts([{ updated_at: "2026-10-12T02:00:00Z", rows: [{ team: "América", rank: 1, points: 20 }] }], now)).toEqual([]);
    expect(standingFacts([{ updated_at: "invalid", rows: [] }, { updated_at: "2026-10-14T02:00:00Z", rows: [{ team: "América", rank: 0, points: 20 }] }], now)).toEqual([]);
  });
  test("cheers only a confirmed increase, not initial scores, corrections or penalties", () => {
    const f = { fixture_id: 1, home_score: 1, away_score: 0, home_team_name: "Real Madrid", away_team_name: "Barcelona", status_short: "2H" };
    expect(scoreReaction(f)).toBeNull();
    expect(scoreReaction(f, { fixture_id: 1, home_score: 0, away_score: 0 })).toContain("Gooool!! Gol del Madrid! 1-0. Hala Madrid!!");
    expect(scoreReaction(f, f)).toBeNull();
    expect(scoreReaction(f, { ...f, home_score: 2 })).toBeNull();
    expect(scoreReaction({ ...f, status_short: "PEN" }, { ...f, home_score: 0 })).toBeNull();
    expect(scoreReaction(f, { ...f, fixture_id: 2, home_score: 0 })).toBeNull();
    expect(scoreReaction(f, { ...f, home_score: null })).toBeNull();
    expect(scoreReaction({ ...f, home_score: 2 }, { ...f, home_score: 0 })).toContain("se movió el marcador");
  });
  test("prioritizes requested clubs and competitions", () => {
    for (const name of ["Chivas", "América", "Real Madrid", "Barcelona", "Champions League"]) expect(chatPriority(name)).toBe(2);
    expect(chatPriority("La Liga")).toBe(1);
    expect(chatPriority("Premier League")).toBe(1);
    expect(chatPriority("Arsenal vs Liverpool", 39)).toBe(1);
    expect(chatPriority("Otro equipo")).toBe(0);
    expect(teamChant("Real Madrid")).toBe("Hala Madrid!!");
    expect(mentionedPlayer("Salah y Liverpool")).toBe("Salah");
  });
});