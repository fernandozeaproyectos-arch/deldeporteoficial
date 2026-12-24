import { createFileRoute } from "@tanstack/react-router";
import { SocialAnalytics } from "@/components/SocialAnalytics";

// Estadísticas de redes: administración ve todo; cada corresponsal solo las suyas
// (el servidor decide qué perfil puede ver cada cuenta).
export const Route = createFileRoute("/_authenticated/estadisticas-redes")({
  head: () => ({
    meta: [
      { title: "Estadísticas de redes · DelDeporte" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: SocialAnalytics,
});
