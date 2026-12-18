import { createFileRoute } from "@tanstack/react-router";
import { CorrespondentStats } from "@/components/CorrespondentStats";
export const Route = createFileRoute("/_authenticated/mis-estadisticas")({
  validateSearch: (s: Record<string, unknown>): { firma?: string } =>
    typeof s.firma === "string" && /^[a-z0-9][a-z0-9-]{1,79}$/.test(s.firma) ? { firma: s.firma } : {},
  head: () => ({
    meta: [{ title: "Mis estadísticas · DelDeporte" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: Stats,
});
function Stats() {
  const { firma } = Route.useSearch();
  return <CorrespondentStats initial={firma} />;
}
