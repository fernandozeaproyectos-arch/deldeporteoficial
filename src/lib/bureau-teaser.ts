import { FOOTBALL_REGIONS } from "./football-region";

/** Three ways of inviting to the correspondent, so that the football pages do not repeat themselves. «strip» leaves it to the videos below the news. */
export type TeaserStyle = "side" | "banner" | "strip";
const STYLES: TeaserStyle[] = ["side", "banner", "strip"];
const ORDER = ["", ...FOOTBALL_REGIONS.map((r) => r.slug as string)];

/** Neighbouring labels never share a style. Spain always goes straight to the videos at the end of its list. */
export function teaserStyle(region?: string): TeaserStyle {
  if (region === "espana") return "strip";
  const at = ORDER.indexOf(region ?? "");
  return STYLES[Math.max(at, 0) % STYLES.length];
}
