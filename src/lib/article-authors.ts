/** Signature used whenever nobody chooses another one. */
export const DEFAULT_AUTHOR = "Redacción DelDeporte";
export const EDITOR_AUTHOR = "Steven Cudriz";

export const cleanAuthor = (name?: string | null) => (name ?? "").replace(/\s+/g, " ").trim().slice(0, 120) || DEFAULT_AUTHOR;
const key = (name: string) => cleanAuthor(name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const sameAuthor = (a: string, b: string) => key(a) === key(b);

/** Newsroom, editor and correspondents, without repeats. */
export function authorChoices(correspondents: string[]) {
  return [DEFAULT_AUTHOR, EDITOR_AUTHOR, ...correspondents]
    .map(cleanAuthor)
    .filter((name, i, all) => all.findIndex((other) => sameAuthor(other, name)) === i);
}
