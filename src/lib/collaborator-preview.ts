import type { Desk } from "./bureau";
/** A preview is a presentation mode, never an identity or a delegated publishing session. */
export function asCollaboratorPreview(d: Desk, slug: string): Desk {
  if (!d.admin || d.storiesUnavailable || d.people.length !== 1 || d.people[0]?.slug !== slug ||
      d.stories.some(s => s.bureau !== slug)) throw Error("No se pudo validar la vista del colaborador.");
  return { ...d, admin: false, delegated: false, invites: [], history: [],
    projects: d.projects.filter(p => p.bureau === slug) };
}
/** Intentionally ignores every supplied mutation callback. */
export function previewRun(notice: () => void): (fn: () => Promise<unknown>, message: string) => void {
  return () => notice();
}
