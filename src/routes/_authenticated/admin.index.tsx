import {Growth} from "@/components/Growth";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { allowed } from "@/lib/editorial-access";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listAdminArticles, getSportsApiUsage, getNewsAutomationStatus, publishRssNow } from "@/lib/admin.functions";
import { FileText, Clock, CheckCircle2, Archive, Pencil } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: AdminDashboard,
});

function AdminDashboard() {
  const { roles, user, isEditor } = useCurrentUser();
  const fetchArticles = useServerFn(listAdminArticles);
  const { data } = useQuery({
    queryKey: ["admin-articles", "all"],
    queryFn: () => fetchArticles({ data: { limit: 200 } }),
  });
  const articles = data?.articles ?? [];
  const byStatus = {
    draft: articles.filter((a: any) => a.status === "draft").length,
    review: articles.filter((a: any) => a.status === "review").length,
    scheduled: articles.filter((a: any) => a.status === "scheduled").length,
    published: articles.filter((a: any) => a.status === "published").length,
    archived: articles.filter((a: any) => a.status === "archived").length,
  };
  const recent = articles.slice(0, 8);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Panel editorial</h1>
          <p className="text-sm text-muted-foreground">Resumen del estado de la redacción.</p>
        </div>
        {allowed(roles,"roles") && <a className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground" href="/admin/corresponsales#gestion">Gestionar contenido de corresponsales</a>}
        {allowed(roles, "save") && <Link to="/admin/articulos/nuevo" className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          + Nueva noticia
        </Link>}
      </header>

      <div className="grid gap-3 md:grid-cols-5">
        <Stat label="Borradores" value={byStatus.draft} icon={<Pencil className="h-4 w-4" />} />
        <Stat label="En revisión" value={byStatus.review} icon={<FileText className="h-4 w-4" />} />
        <Stat label="Programados" value={byStatus.scheduled} icon={<Clock className="h-4 w-4" />} />
        <Stat label="Publicados" value={byStatus.published} icon={<CheckCircle2 className="h-4 w-4" />} />
        <Stat label="Archivados" value={byStatus.archived} icon={<Archive className="h-4 w-4" />} />
      </div>

      {allowed(roles,"roles") && <Growth/>}
      <NewsAutomation canPublish={allowed(roles, "publish")} />

      <SportsApiUsage />

      <section className="rounded-lg border bg-background">
        <header className="border-b px-4 py-3 text-sm font-semibold">Actividad reciente</header>
        <ul className="divide-y">
          {recent.map((a: any) => (
            <li key={a.id} className="flex items-center gap-3 px-4 py-3">
              <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${statusColor(a.status)}`}>{a.status}</span>
              {isEditor || (allowed(roles, "save") && a.author_id === user?.id && ["draft", "review"].includes(a.status)) ? <Link to="/admin/articulos/$id/editar" params={{ id: a.id }} className="flex-1 truncate text-sm font-medium hover:text-primary">
                {a.title}
              </Link> : a.title}
              <span className="hidden sm:block text-xs text-muted-foreground">{new Date(a.updated_at).toLocaleString()}</span>
            </li>
          ))}
          {recent.length === 0 && (
            <li className="px-4 py-6 text-center text-sm text-muted-foreground">Sin artículos todavía.</li>
          )}
        </ul>
      </section>
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-background p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">{icon} {label}</div>
      <div className="mt-2 text-3xl font-extrabold tabular-nums">{value}</div>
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

/** Consumo observado, sin cupo interno de consultas. */
function SportsApiUsage() {
  const fetchUsage = useServerFn(getSportsApiUsage);
  const { data } = useQuery({
    queryKey: ["sports-api-usage"],
    queryFn: () => fetchUsage({}),
    refetchInterval: 60_000,
  });
  if (!data) return null;
  const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "—");
  return (
    <section className="rounded-lg border bg-background">
      <header className="border-b px-4 py-3 text-sm font-semibold">Marcadores · consumo de hoy</header>
      <dl className="grid gap-3 p-4 text-sm sm:grid-cols-5">
        <div><dt className="text-xs text-muted-foreground">Consultas usadas</dt><dd className="font-semibold">{data.used} · sin límite interno</dd></div>
        <div><dt className="text-xs text-muted-foreground">Restantes del proveedor</dt><dd className="font-semibold">{data.available ?? "No informado"}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Última actualización</dt><dd>{fmt(data.lastUpdate)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Último resultado</dt><dd className="truncate">{data.lastResult ?? "—"}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Próximo ciclo</dt><dd>{fmt(data.nextAllowedAt)}</dd></div>
      </dl>
    </section>
  );
}

/** Estado del ciclo automático de noticias. */
function NewsAutomation({ canPublish }: { canPublish: boolean }) {
  const fetchStatus = useServerFn(getNewsAutomationStatus);
  const runNow = useServerFn(publishRssNow);
  const queryClient = useQueryClient();
  const publication = useMutation({
    mutationFn: () => runNow({}),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({queryKey: ["news-automation"]}),
        queryClient.invalidateQueries({queryKey: ["admin-articles"]}),
      ]);
    },
  });
  const { data } = useQuery({
    queryKey: ["news-automation"],
    queryFn: () => fetchStatus({}),
    refetchInterval: 120_000,
  });
  if (!data) return null;
  const fmt = (iso?: string | null) => (iso ? new Date(iso).toLocaleString() : "—");
  return (
    <section className="rounded-lg border bg-background">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 text-sm font-semibold">
        <span>Publicación automática de noticias</span>
        {canPublish && <button type="button" onClick={() => publication.mutate()} disabled={publication.isPending}
          className="rounded-md bg-primary px-3 py-2 text-primary-foreground disabled:opacity-50">
          {publication.isPending ? "Buscando y publicando…" : "Publicar noticias RSS ahora"}
        </button>}
      </header>
      {publication.isError && <p role="alert" className="border-b px-4 py-3 text-sm text-red-700">{publication.error.message}</p>}
      {publication.data && <div role="status" className="border-b px-4 py-3 text-sm">
        <p>{publication.data.articles.length ? `${publication.data.articles.length} noticias publicadas y verificadas.` : publication.data.outcome}</p>
        {publication.data.warning && <p className="mt-1 text-amber-800">El ciclo publicó estas noticias y luego se interrumpió: {publication.data.warning}</p>}
        {publication.data.articles.map((article) => <p key={article.slug}>
          <Link to="/noticia/$slug" params={{slug: article.slug}} className="text-primary underline">{article.title}</Link>
        </p>)}
      </div>}
      {data.alertLevel === "roja" && (
        <p className="border-b bg-red-50 px-4 py-2 text-xs font-semibold text-red-800">
          Alerta roja: sin publicaciones después de las 10:00 o más de 6 horas sin una noticia nueva
          {data.failureKind ? ` · motivo del último ciclo: ${data.failureKind}` : ""}.
        </p>
      )}
      {data.alertLevel === "amarilla" && (
        <p className="border-b bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800">
          Alerta: 3 horas sin publicar en horario activo
          {data.failureKind ? ` · motivo del último ciclo: ${data.failureKind}` : ""}.
        </p>
      )}
      {data.priorityAlert && (
        <p className="border-b bg-orange-50 px-4 py-2 text-xs font-semibold text-orange-800">
          Hay candidatos prioritarios válidos y no se publica ninguno desde hace más de 2 horas.
        </p>
      )}
      <dl className="grid gap-3 p-4 text-sm sm:grid-cols-4">
        <div><dt className="text-xs text-muted-foreground">Última ejecución</dt><dd>{fmt(data.lastRunAt)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Último resultado</dt><dd className="font-semibold">{data.lastOutcome ?? "—"}</dd></div>
        <div>
          <dt className="text-xs text-muted-foreground">Publicadas hoy</dt>
          <dd className="font-semibold tabular-nums">
            {data.publishedToday}
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              (sin límite)
            </span>
          </dd>
        </div>
        <div><dt className="text-xs text-muted-foreground">Próxima ejecución</dt><dd>{fmt(data.nextRunAt)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Candidatos válidos</dt><dd className="font-semibold tabular-nums">{data.candidates}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Candidatos prioritarios</dt><dd className="font-semibold tabular-nums">{data.priorityCandidates}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Motor editorial</dt><dd className="font-semibold">RSS · sin IA</dd></div>
        <div><dt className="text-xs text-muted-foreground">Programación</dt><dd className="font-semibold">Cada 30 minutos · sin límite de publicaciones</dd></div>
        <div><dt className="text-xs text-muted-foreground">Pendientes de revisión (24 h)</dt><dd className="font-semibold tabular-nums">{data.pending}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Duplicadas</dt><dd className="font-semibold tabular-nums">{data.duplicates}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Descartes registrados hoy</dt><dd className="font-semibold tabular-nums">{data.blockedToday}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Reparadas automáticamente</dt><dd className="font-semibold tabular-nums">{data.repairedToday}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Notas por ciclo</dt><dd className="font-semibold tabular-nums">{data.notesPerCall}</dd></div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-muted-foreground">Última publicación</dt>
          <dd className="truncate">{data.lastArticle ? `${data.lastArticle.title} · ${fmt(data.lastArticle.publishedAt)}` : "—"}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-muted-foreground">Club o jugador prioritario</dt>
          <dd className="truncate">{data.topPriority ?? "—"}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-muted-foreground">Motivos principales de rechazo</dt>
          <dd className="whitespace-normal break-words">{data.topReasons.length ? data.topReasons.join(" · ") : "No hay motivos de rechazo registrados."}</dd>
        </div>
        <div className="sm:col-span-4">
          <dt className="text-xs text-muted-foreground">Error más reciente</dt>
          <dd className="truncate">{data.lastError ?? "Sin errores"}</dd>
        </div>
      </dl>

      {data.pendingReviews.length > 0 && <section className="border-t px-4 py-3">
        <h3 className="font-semibold">Noticias pendientes: motivos concretos</h3>
        <p className="mt-1 text-xs text-muted-foreground">Las pendientes se vuelven a extraer y corregir antes de publicarse. El ciclo continúa con las demás noticias.</p>
        <ul className="mt-3 space-y-3 text-sm">
          {data.pendingReviews.map((article) => <li key={article.id}>
            <Link to="/admin/articulos/$id/editar" params={{id:article.id}} className="font-medium text-primary underline">{article.title}</Link>
            <p className="mt-1 whitespace-normal break-words text-muted-foreground">{article.review_reason || "Pendiente de revisión editorial."}</p>
          </li>)}
        </ul>
      </section>}
      {data.detailIncomplete && <p className="border-t px-4 py-2 text-xs text-muted-foreground">El registro anterior estaba incompleto; se muestran los motivos guardados en cada borrador.</p>}

      {data.sourceAlerts?.length ? (
        <div className="border-t px-4 py-3 text-sm text-destructive">
          {data.sourceAlerts.map((a: string) => (
            <p key={a}>⚠ {a}</p>
          ))}
        </div>
      ) : null}

      {data.sources?.length ? (
        <div className="border-t">
          <header className="px-4 py-3 text-sm font-semibold">Salud de fuentes</header>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-muted-foreground">
                <tr className="border-b">
                  <th className="px-4 py-2 text-left font-medium">Fuente</th>
                  <th className="px-2 py-2 text-left font-medium">Última consulta</th>
                  <th className="px-2 py-2 text-left font-medium">Resultado</th>
                  <th className="px-2 py-2 text-right font-medium">Encontradas</th>
                  <th className="px-2 py-2 text-right font-medium">Utilizables</th>
                  <th className="px-2 py-2 text-left font-medium">Método</th>
                  <th className="px-2 py-2 text-left font-medium">Más reciente</th>
                  <th className="px-2 py-2 text-left font-medium">Error</th>
                  <th className="px-4 py-2 text-left font-medium">Próxima</th>
                </tr>
              </thead>
              <tbody>
                {data.sources.map((s: any) => (
                  <tr key={s.id} className="border-b last:border-0">
                    <td className="px-4 py-2 font-medium">{s.name}</td>
                    <td className="px-2 py-2">{fmt(s.lastCheckedAt)}</td>
                    <td className="px-2 py-2">{s.result}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{s.found}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{s.usable}</td>
                    <td className="px-2 py-2">{s.method ?? "—"}</td>
                    <td className="px-2 py-2">{fmt(s.latestAt)}</td>
                    <td className="px-2 py-2 max-w-[16rem] truncate">{s.lastError ?? "—"}</td>
                    <td className="px-4 py-2">{fmt(s.nextCheckAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </section>
  );
}
