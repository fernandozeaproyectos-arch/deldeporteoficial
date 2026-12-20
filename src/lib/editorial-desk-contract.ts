import type { Desk } from "./bureau";

/** A public directory is not a valid editorial desk, even when it contains stories. */
export function assertEditorialDesk(value: unknown, expectedAdmin?: boolean): asserts value is Desk {
  if (!value || typeof value !== "object") throw Error("No se recibió la redacción privada.");
  const d = value as Partial<Desk>;
  if (typeof d.admin !== "boolean" || !Array.isArray(d.people) || !Array.isArray(d.projects) ||
      !Array.isArray(d.invites) || !Array.isArray(d.stories) ||
      d.people.some(p => !p || typeof p.linked !== "boolean") ||
      d.stories.some(s => !s || typeof s.status !== "string" || !Array.isArray(s.photos))) {
    throw Error("Se recibió una respuesta incompleta de la redacción privada. Actualiza e inténtalo de nuevo.");
  }
  if (expectedAdmin === true && !d.admin) {
    throw Error("Tu sesión es ADMIN, pero la redacción no confirmó ese permiso. Actualiza e inténtalo de nuevo.");
  }
}
export function readEditorialDesk(value: unknown, expectedAdmin?: boolean): Desk {
  if (!value || typeof value !== "object" || !("kind" in value) || value.kind !== "editorial-desk-v1" || !("desk" in value)) {
    throw Error("No se recibió el panel privado de colaboradores. Actualiza e inténtalo de nuevo.");
  }
  assertEditorialDesk(value.desk, expectedAdmin);
  return value.desk;
}
