import { useCurrentUser } from "@/hooks/useCurrentUser";
import { allowed } from "@/lib/editorial-access";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { listAdminArticles, deleteArticle } from "@/lib/admin.functions";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/articulos")({
  component: AdminArticles,
});

const STATUSES = ["all", "draft", "review", "scheduled", "published", "archived"] as const;

function AdminArticles() {
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("all");
  const { roles, user, isEditor } = useCurrentUser();
  const fetchArticles = useServerFn(listAdminArticles);
  const delFn = useServerFn(deleteArticle);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-articles", status],
    queryFn: () => fetchArticles({ data: { status: status === "all" ? undefined : status, limit: 200 } }),
  });
  const articles = data?.articles ?? [];

  async function handleDelete(id: string) {
    if (!confirm("¿Borrar este artículo? Esta acción no se puede deshacer.")) return;
    try {
      await delFn({ data: { id } });
      toast.success("Artículo borrado");
      qc.invalidateQueries({ queryKey: ["admin-articles"] });
    } catch (e: any) {
      toast.error(e.message ?? "Error al borrar");
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Artículos</h1>
          <p className="text-sm text-muted-foreground">{articles.length} resultados</p>
        </div>
        {allowed(roles, "save") && <Link to="/admin/articulos/nuevo" className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          + Nueva noticia
        </Link>}
      </header>

      <div className="flex flex-wrap gap-2">
        {STATUSES.map(s => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${status === s ? "bg-primary text-primary-foreground" : "bg-background border"}`}
          >
            {s === "all" ? "Todos" : s}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border bg-background">
        <table className="min-w-full text-sm">
          <thead className="bg-secondary/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">Título</th>
              <th className="px-3 py-2 text-left">Categoría</th>
              <th className="px-3 py-2 text-left">Tipo</th>
              <th className="px-3 py-2 text-left">Estado</th>
              <th className="px-3 py-2 text-left">Actualizado</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">Cargando…</td></tr>
            )}
            {!isLoading && articles.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">Sin artículos.</td></tr>
            )}
            {articles.map((a: any) => (
              <tr key={a.id} className="hover:bg-secondary/30">
                <td className="px-3 py-2">
                  {isEditor || (allowed(roles, "save") && a.author_id === user?.id && ["draft", "review"].includes(a.status)) ? <Link to="/admin/articulos/$id/editar" params={{ id: a.id }} className="font-medium hover:text-primary">
                    {a.title}
                  </Link> : a.title}
                </td>
                <td className="px-3 py-2 text-xs uppercase">{a.category}</td>
                <td className="px-3 py-2 text-xs uppercase">{a.article_type}</td>
                <td className="px-3 py-2"><span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${statusColor(a.status)}`}>{a.status}</span></td>
                <td className="px-3 py-2 text-xs text-muted-foreground">{new Date(a.updated_at).toLocaleString()}</td>
                <td className="px-3 py-2 text-right">
                  {isEditor && <button onClick={() => handleDelete(a.id)} className="rounded p-1.5 text-red-600 hover:bg-red-50" aria-label="Borrar">
                    <Trash2 className="h-4 w-4" />
                  </button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function statusColor(s: string) {
  switch (s) {
    case "published": return "bg-emerald-100 text-emerald-700";
    case "scheduled": return "bg-blue-100 text-blue-700";
    case "review": return "bg-amber-100 text-amber-700";
    case "archived": return "bg-gray-200 text-gray-700";
    default: return "bg-secondary text-foreground";
  }
}