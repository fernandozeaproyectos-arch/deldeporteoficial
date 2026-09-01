import { createFileRoute } from "@tanstack/react-router";
import { ArticleEditor } from "@/components/admin/ArticleEditor";
import { useCurrentUser } from "@/hooks/useCurrentUser";

export const Route = createFileRoute("/_authenticated/admin/articulos_/nuevo")({
  component: NewArticle,
});

function NewArticle() {
  const { isEditor } = useCurrentUser();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Nueva noticia</h1>
      <ArticleEditor isEditor={isEditor} />
    </div>
  );
}