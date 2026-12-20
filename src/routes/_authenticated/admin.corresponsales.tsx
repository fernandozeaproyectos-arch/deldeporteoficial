import { readDeskSearch } from "@/lib/admin-navigation";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Newsroom } from "@/components/Newsroom";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { getCorrespondentEditorialDesk } from "@/lib/editorial-desk.functions";
import { readEditorialDesk } from "@/lib/editorial-desk-contract";

export const Route = createFileRoute("/_authenticated/admin/corresponsales")({
  validateSearch: readDeskSearch,
  component: CorrespondentAdmin,
});
function CorrespondentAdmin() {
  const { seccion } = Route.useSearch();
  const { ready, rolesLoading, isAdmin, isEditor } = useCurrentUser();
  const fetchDesk = useServerFn(getCorrespondentEditorialDesk);
  if (!ready || rolesLoading) return <p role="status">Comprobando permisos de colaboradores…</p>;
  if (!isEditor) return <p role="alert">No tienes permisos editoriales para esta sección.</p>;
  return <Newsroom key={isAdmin ? "admin" : "editor"} staff initialSection={isAdmin ? seccion : undefined}
    loadStaffDesk={async scope => readEditorialDesk(await fetchDesk({ data: { administrator: isAdmin, scope } }), isAdmin)}
  />;
}
