import { createFileRoute, redirect } from "@tanstack/react-router";

// Perfil oculto por ahora: la dirección antigua lleva a «Quiénes somos» con una redirección permanente.
export const Route = createFileRoute("/autor/steven-cudriz")({
  beforeLoad: () => {
    throw redirect({ to: "/quienes-somos", statusCode: 301 });
  },
});
