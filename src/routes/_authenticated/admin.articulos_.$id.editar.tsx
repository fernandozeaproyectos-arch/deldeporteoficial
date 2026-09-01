import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getAdminArticle } from "@/lib/admin.functions";
import { ArticleEditor } from "@/components/admin/ArticleEditor";
import { useCurrentUser } from "@/hooks/useCurrentUser";

export const Route = createFileRoute("/_authenticated/admin/articulos_/$id/editar")({
  component: EditArticle,
});

function EditArticle() {
  const { id } = Route.useParams();
  const { isEditor } = useCurrentUser();
  const fetchOne = useServerFn(getAdminArticle);
  const { data, isLoading } = useQuery({
    queryKey: ["admin-article", id],
    queryFn: () => fetchOne({ data: { id } }),
  });

  if (isLoading) return <div className="text-sm text-muted-foreground">Cargando…</div>;
  if (!data?.article) return <div className="text-sm text-muted-foreground">No encontrado.</div>;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Editar noticia</h1>
      <ArticleEditor initial={data.article} isEditor={isEditor} />
    </div>
  );
}