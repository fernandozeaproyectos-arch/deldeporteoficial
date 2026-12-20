import { createFileRoute, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Newsroom, CollaboratorPreview } from "@/components/Newsroom";
import { getMyRoles } from "@/lib/admin.functions";
import { allowed } from "@/lib/editorial-access";
import { getCorrespondentEditorialDesk } from "@/lib/editorial-desk.functions";
import { readEditorialDesk } from "@/lib/editorial-desk-contract";
export const Route = createFileRoute("/_authenticated/mi-redaccion")({
  validateSearch: (search: Record<string, unknown>): { vista?: "colaborador"; firma?: string } => ({
    ...(search.vista === "colaborador" ? { vista: "colaborador" as const } : {}),
    ...(search.vista === "colaborador" && typeof search.firma === "string" && /^[a-z0-9][a-z0-9-]{1,79}$/.test(search.firma) ? { firma: search.firma } : {}),
  }),
  beforeLoad: async ({ search }) => {
    if (search.vista === "colaborador") {
      const { roles } = await getMyRoles();
      if (!allowed(roles, "roles")) throw redirect({ to: "/mi-redaccion", search: {} });
    }
  },
  head: () => ({
    meta: [{ title: "Mi redacción · DelDeporte" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: NewsroomRoute,
});
function NewsroomRoute() {
  const { vista, firma } = Route.useSearch();
  const fetchDesk = useServerFn(getCorrespondentEditorialDesk);
  return vista === "colaborador"
    ? <CollaboratorPreview key={firma || "select"} initial={firma}
        loadStaffDesk={async scope => readEditorialDesk(await fetchDesk({data:{ administrator:true, scope }}),true)} />
    : <Newsroom />;
}
