import { useCurrentUser } from "@/hooks/useCurrentUser";
import { allowed } from "@/lib/editorial-access";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { STATE_LABELS } from "@/lib/admin-control";
import { listAdminArticles, deleteArticle, retireAndRedirect, listArticleRedirects, saveArticleRedirect } from "@/lib/admin.functions";
import { toast } from "sonner";
import { Trash2, CornerUpRight } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/articulos")({
  component: AdminArticles,
});

const STATUSES = ["all", "draft", "review", "scheduled", "published", "archived"] as const;

function AdminArticles() {
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("all");
  const [term, setTerm] = useState("");
  const [search, setSearch] = useState("");
  const [today, setToday] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const initial = (q.get("buscar") || "").slice(0, 100);
    setTerm(initial); setSearch(initial.trim());
    const s = STATUSES.find(s => s === q.get("estado"));
    if (s) setStatus(s);
    if (q.get("hoy") === "1") {setToday(true); setStatus("published");}
  }, []);
  const { roles, user, isEditor } = useCurrentUser();
  const fetchArticles = useServerFn(listAdminArticles);
  const delFn = useServerFn(deleteArticle);
  const retireFn = useServerFn(retireAndRedirect);
  const qc = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin-articles", status, search, today, user?.id],
    queryFn: () => fetchArticles({ data: { status: status === "all" ? undefined : status, limit: 200, search: search || undefined, today } }),
  });
  const articles = data?.articles ?? [];

  async function handleRetire(id: string, title: string) {
    const to = prompt(
      `Retirar «${title.slice(0, 80)}» y redirigir su dirección a… (pega la dirección de otra nota o sección de deldeporte.com)`,
    );
    if (!to?.trim()) return;
    try {
      const r = await retireFn({ data: { id, to } });
      toast.success(`Retirada. /noticia/${r.from} ahora lleva a ${r.to}`);
      qc.invalidateQueries({ queryKey: ["admin-articles"] });
      qc.invalidateQueries({ queryKey: ["article-redirects"] });
    } catch (e: any) {
      toast.error(e.message ?? "No se pudo retirar");
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Borrar este artículo? Esta acción no se puede deshacer.\n\nSi estaba publicado, su dirección dará error 404. Para no perderla en Google, usa mejor «Retirar y redirigir».")) return;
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
          <p className="text-sm text-muted-foreground">{isError ? "No se pudo consultar el listado" : articles.length === 200 ? "Primeros 200 resultados" : articles.length + " resultados"}</p>
        </div>
        {allowed(roles, "save") && <Link to="/admin/articulos/nuevo" className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          + Nueva noticia
        </Link>}
      </header>

      <form onSubmit={e => { e.preventDefault(); setSearch(term.trim()); }} className="flex flex-wrap gap-2 rounded-lg border bg-background p-3">
        <input aria-label="Buscar por título" type="search" value={term} onChange={e => setTerm(e.target.value)} maxLength={100} placeholder="Buscar por título…" className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 text-sm"/>
        <button className="rounded-md bg-primary px-4 py-2 text-sm font-bold uppercase text-primary-foreground" type="submit">Buscar</button>
        {search && <button type="button" className="rounded-md border px-3 py-2 text-sm" onClick={() => {setTerm("");setSearch("");}}>Limpiar</button>}
      </form>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={today} className={"rounded-full px-3 py-1 text-xs font-bold uppercase "+(today ? "bg-primary text-primary-foreground" : "border bg-background")} onClick={() => {setToday(true);setStatus("published");}}>Publicados hoy</button>
        {STATUSES.map(s => (
          <button
            key={s}
            aria-pressed={status === s && !today}
            onClick={() => {setStatus(s); setToday(false);}}
            className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${status === s && !today ? "bg-primary text-primary-foreground" : "bg-background border"}`}
          >
            {s === "all" ? "Todos" : STATE_LABELS[s]}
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
            {isError && <tr><td colSpan={6} className="px-4 py-6 text-center text-destructive">No se pudo cargar. <button onClick={() => refetch()} className="underline">Reintentar</button></td></tr>}
            {!isLoading && !isError && articles.length === 0 && (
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
                <td className="px-3 py-2"><span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${statusColor(a.status)}`}>{STATE_LABELS[a.status] ?? a.status}</span></td>
                <td className="px-3 py-2 text-xs text-muted-foreground">{new Date(a.updated_at).toLocaleString()}</td>
                <td className="px-3 py-2 text-right">
                  {isEditor && a.status === "published" && <button onClick={() => handleRetire(a.id, a.title)} className="rounded p-1.5 text-amber-700 hover:bg-amber-50" aria-label="Retirar y redirigir" title="Retirar y redirigir">
                    <CornerUpRight className="h-4 w-4" />
                  </button>}
                  {isEditor && <button onClick={() => handleDelete(a.id)} className="rounded p-1.5 text-red-600 hover:bg-red-50" aria-label="Borrar">
                    <Trash2 className="h-4 w-4" />
                  </button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {isEditor && <Redirects />}
    </div>
  );
}

function Redirects() {
  const listFn = useServerFn(listArticleRedirects);
  const saveFn = useServerFn(saveArticleRedirect);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { data, error } = useQuery({ queryKey: ["article-redirects"], queryFn: () => listFn(), enabled: open });
  async function save(remove?: string) {
    try {
      await saveFn({ data: remove ? { from: remove, to: "", remove: true } : { from, to } });
      toast.success(remove ? "Redirección quitada" : "Redirección guardada");
      if (!remove) { setFrom(""); setTo(""); }
      qc.invalidateQueries({ queryKey: ["article-redirects"] });
    } catch (e: any) {
      toast.error(e.message ?? "No se pudo guardar");
    }
  }
  return (
    <details className="rounded-lg border bg-card p-4 text-sm" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="cursor-pointer font-semibold">Redirecciones de notas retiradas</summary>
      <p className="mt-2 text-muted-foreground">
        Una nota retirada lleva a otra página con una redirección permanente (301), en lugar de dar error 404. También sirve para notas antiguas que Search Console marca como «Not found (404)».
      </p>
      <form className="mt-3 grid gap-2 md:grid-cols-[1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <input className="rounded-md border bg-background px-3 py-2" placeholder="Dirección antigua (https://deldeporte.com/noticia/…)" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input className="rounded-md border bg-background px-3 py-2" placeholder="Llevar a (otra nota o sección)" value={to} onChange={(e) => setTo(e.target.value)} />
        <button className="rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground">Guardar</button>
      </form>
      {error && <p className="mt-2 text-destructive">{(error as Error).message}</p>}
      {!!data?.length && (
        <ul className="mt-3 divide-y">
          {data.map((r) => (
            <li key={r.from_slug} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="min-w-0 break-all"><code>/noticia/{r.from_slug}</code> → <a className="text-primary underline" href={r.to_path} target="_blank" rel="noreferrer">{r.to_path}</a></span>
              <button type="button" className="text-xs text-muted-foreground underline" onClick={() => confirm("¿Quitar esta redirección? La dirección volverá a dar 404.") && save(r.from_slug)}>Quitar</button>
            </li>
          ))}
        </ul>
      )}
    </details>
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