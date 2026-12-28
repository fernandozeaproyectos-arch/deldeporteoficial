import { tr } from "@/lib/i18n/core";
/** Competitions with match pages. Kept apart from the engine so other sections can link cheaply. */
export const MATCH_LEAGUES: ReadonlySet<number> = new Set([2, 262, 140, 39, 135, 78, 61, 253, 128, 239, 71, 13, 11, 307, 3, 848]);

const plain = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ø/g, "o")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
/** /analytics/partido/<slug>: only the final number identifies the match. */
export const matchSlug = (home: string, away: string, id: number) => `${plain(home)}-vs-${plain(away)}-${id}`;
export function matchId(slug: string): number | null {
  const id = Number(/(?:^|-)(\d{1,12})$/.exec(slug)?.[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
/** The provider's round names, only when their meaning is clear. */
export function roundLabel(round: string | null): string | null {
  const day = /(?:^| - )(\d{1,2})$/.exec(round ?? "")?.[1];
  return day ? tr("Jornada {0}", [day]) : null;
}
