/** What a reader typed, without the characters that have a meaning inside a database filter. */
export const searchTerm = (text: string) => text.replace(/[%_,()"\\*]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);

const compact = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Correspondents named in a search: "kelbys", "El Kelbys", "elkelbys" or "notas de El Kelbys". */
export function namedPeople<T extends { name: string }>(people: T[], text: string): T[] {
  const typed = compact(text);
  if (typed.length < 4) return [];
  return people.filter((person) => {
    const name = compact(person.name);
    return name.length >= 4 && (name.includes(typed) || typed.includes(name));
  });
}

/** Headline, summary and, when a correspondent is named, every story they sign. */
export function searchFilter(term: string, people: { name: string }[]) {
  const pattern = `"%${term}%"`;
  return [
    `title.ilike.${pattern}`,
    `excerpt.ilike.${pattern}`,
    ...people.map((person) => searchTerm(person.name)).filter(Boolean).map((name) => `author.ilike."${name}"`),
  ].join(",");
}
