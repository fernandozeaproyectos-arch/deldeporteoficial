// ─────────────────────────────────────────────────────────────────────────────
// RECUPERACIÓN HISTÓRICA — CERRADA DEFINITIVAMENTE.
//
// La recuperación editorial del 14 al 20 de septiembre de 2026 terminó y el
// proceso queda desactivado de forma permanente para impedir ejecuciones
// automáticas o manuales accidentales. Las notas y los campos de archivo ya
// creados se conservan intactos: no se borra contenido ni se alteran URLs.
// ─────────────────────────────────────────────────────────────────────────────
import { createFileRoute } from "@tanstack/react-router";

const CLOSED = {
  ok: false,
  disabled: true,
  message:
    "La recuperación histórica (14–20 de septiembre de 2026) está cerrada de forma permanente. El proceso no puede ejecutarse.",
};

export const Route = createFileRoute("/api/public/hooks/recover-archive")({
  server: {
    handlers: {
      GET: async () => Response.json(CLOSED, { status: 410 }),
      POST: async () => Response.json(CLOSED, { status: 410 }),
    },
  },
});
