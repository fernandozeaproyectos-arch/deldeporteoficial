import { describe, expect, test } from "bun:test";
import { NFL_TEAMS, nflTeamsIn, nflCoverKey, nflCoverUrl, commonsThumb } from "../src/lib/nfl";
import { nflCoverSvg } from "../src/lib/nfl.server";
import { imageCandidateProblem } from "../src/lib/cover-image";

describe("NFL: equipos de una nota y portada propia", () => {
  test("32 equipos, cada uno con estrella y foto de Commons", () => {
    expect(NFL_TEAMS).toHaveLength(32);
    for (const t of NFL_TEAMS) expect(t.photo).toMatch(/^[0-9a-f]\/[0-9a-f]{2}\/[^/]+\.(jpg|png)$/i);
  });
  test("reconoce nombres en español, en inglés y por su estrella", () => {
    expect(nflCoverKey(nflTeamsIn({ title: "Los Jefes de Kansas City reciben a los Bills" }))).toBe("KC-BUF");
    expect(nflCoverKey(nflTeamsIn({ title: "Mahomes brilla ante los Raiders" }))).toBe("KC-LV");
    expect(nflCoverKey(nflTeamsIn({ title: "Los Empacadores sufren", excerpt: "Green Bay cayó en casa" }))).toBe("GB");
    expect(nflTeamsIn({ title: "Real Madrid gana el derbi" })).toEqual([]);
  });
  test("la portada no cae en los filtros de imágenes de interfaz", () => {
    const teams = nflTeamsIn({ title: "Chiefs vs Bills" });
    expect(imageCandidateProblem(nflCoverUrl(teams))).toBeNull();
    expect(commonsThumb(teams[0]!.photo, 960)).toMatch(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/.+\/960px-/);
  });
  test("sin foto ni escudo la portada se arma igual, con récord", () => {
    const [kc, buf] = nflTeamsIn({ title: "Chiefs vs Bills" });
    const svg = nflCoverSvg(
      [{ team: kc!, photo: null, logo: null, color: "#E31837", record: "10-5" }, { team: buf!, photo: null, logo: null, color: "#00338D", record: "11-4" }],
      "data:image/jpeg;base64,AA==",
    );
    expect(svg).toContain(">KC<");
    expect(svg).toContain(">11-4<");
    expect(svg).toContain('width="1200" height="675"');
  });
});
