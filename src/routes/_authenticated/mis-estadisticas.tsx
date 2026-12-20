import { createFileRoute, redirect } from "@tanstack/react-router";
import { getMyRoles } from "@/lib/admin.functions";
import { allowed } from "@/lib/editorial-access";
import { CorrespondentStats } from "@/components/CorrespondentStats";
export const Route = createFileRoute("/_authenticated/mis-estadisticas")({
  beforeLoad: async () => {
    const { roles } = await getMyRoles();
    if (!allowed(roles, "correspondentStats")) {
      if (allowed(roles, "submission")) throw redirect({ to: "/mi-redaccion" });
      throw redirect({ to: "/" });
    }
  },
  validateSearch: (s: Record<string, unknown>): { firma?: string } =>
    typeof s.firma === "string" && /^[a-z0-9][a-z0-9-]{1,79}$/.test(s.firma) ? { firma: s.firma } : {},
  head: () => ({
    meta: [{ title: "Estadísticas de corresponsales · DelDeporte" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: Stats,
});
function Stats() {
  const { firma } = Route.useSearch();
  return <CorrespondentStats initial={firma} />;
}
