import { readBusinessSearch, type BusinessModule } from "@/lib/admin-navigation";
import { CorrespondentStats } from "@/components/CorrespondentStats";
import { PortalAnalytics } from "@/components/PortalAnalytics";
import { Growth } from "@/components/Growth";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { allowed } from "@/lib/editorial-access";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getSportsApiUsage, getNewsAutomationStatus, publishRssNow, getMyRoles } from "@/lib/admin.functions";
import { getControlCenter } from "@/lib/admin-control.functions";
import { ARTICLE_STATES, STATE_LABELS, formatCount, formatEditorialTime } from "@/lib/admin-control";
import { useEffect, useState, type ReactNode } from "react";
import { FileText, Clock, CheckCircle2, Archive, Pencil, Activity, ArrowUpRight, Bell, Users, CalendarClock, Download, RefreshCw, BarChart3, Newspaper, Share2, Globe, BriefcaseBusiness } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/")({
  validateSearch: readBusinessSearch,
  beforeLoad: async ({search}) => {
    if (search.modulo) {
      const {roles} = await getMyRoles();
      if (!allowed(roles,search.modulo === "portal" ? "portalAnalytics" : "correspondentStats")) throw redirect({to:"/admin",search:{}});
    }
  },
  component: AdminHome,
});
function AdminHome() {
  const {modulo} = Route.useSearch();
  return modulo ? <BusinessModuleView key={modulo} modulo={modulo}/> : <AdminDashboard/>;
}
type Snapshot = Awaited<ReturnType<typeof getControlCenter>>;
const icons = { draft: Pencil, review: FileText, scheduled: Clock, published: CheckCircle2, archived: Archive };
const number = formatCount;
const when = formatEditorialTime;
const linkStyle = "inline-flex items-center gap-1 text-xs font-bold uppercase text-primary hover:underline";
const panel = "min-w-0 rounded-xl border bg-background shadow-sm";
const heading = "text-xl font-display uppercase";

function BusinessModuleView({modulo}: {modulo:BusinessModule}) {
  const {user, ready, rolesLoading, isAdmin} = useCurrentUser();
  const fetchSnapshot = useServerFn(getControlCenter);
  const snapshot = useQuery({
    queryKey:["admin-articles","control-center",user?.id,isAdmin],
    queryFn:() => fetchSnapshot(),
    enabled:ready && isAdmin && (modulo === "equipo" || modulo === "comercial") && !!user?.id,
    staleTime:30_000,
  });
  if (!ready || rolesLoading) return <p role="status">Comprobando permisos…</p>;
  if (!isAdmin) return <p role="alert">Esta sección está reservada al administrador.</p>;
  const title = {portal:"Estadísticas del portal",equipo:"Estadísticas del equipo",seo:"SEO y posicionamiento",comercial:"Centro comercial"}[modulo];
  const Icon = {portal:BarChart3,equipo:Users,seo:Globe,comercial:BriefcaseBusiness}[modulo];
  const admin = snapshot.isError ? undefined : snapshot.data?.admin;
  return <div className="mx-auto max-w-[1520px] space-y-5">
    <header className="rounded-2xl bg-[#102521] p-5 text-white sm:p-7">
      <Link to="/admin" search={{}} className="text-xs font-semibold text-emerald-200 hover:underline">← Centro de control</Link>
      <h1 className="mt-3 flex flex-wrap items-center gap-3 text-3xl font-black uppercase sm:text-4xl"><Icon size={26}/>{title}</h1>
    </header>
    {(modulo === "equipo" || modulo === "comercial") && <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <p role="status" className="text-muted-foreground">{snapshot.isPending ? "Consultando datos…" : snapshot.isError ? "No se pudo cargar el resumen." : admin ? "Información privada de administración" : "No hay datos administrativos disponibles."}</p>
      <button type="button" onClick={() => void snapshot.refetch()} disabled={snapshot.isFetching} className="flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-semibold disabled:opacity-50"><RefreshCw size={15}/> Actualizar</button>
    </div>}
    {modulo === "portal" && <PortalAnalytics userId={user?.id}/>}
    {modulo === "equipo" && <><TeamSection admin={admin}/><CorrespondentStats embedded/></>}
    {modulo === "seo" && <Growth expanded/>}
    {modulo === "comercial" && <CommercialSection admin={admin}/>}
  </div>;
}
function TeamSection({admin}: {admin:Snapshot["admin"]|undefined}) {
  return <section className={panel+" p-4 sm:p-5"}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className={heading}>Red de corresponsales</h2><Link className={linkStyle} to="/mis-estadisticas">Estadísticas por corresponsal <ArrowUpRight size={15}/></Link></div>
      <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-3">
        <Stat label="Registrados" value={admin?.people} icon={<Users size={16}/>} href="/admin/corresponsales"/>
        <Stat label="Cuenta vinculada" value={admin?.linked} icon={<CheckCircle2 size={16}/>} href="/admin/corresponsales"/>
        <Stat label="Entregas en revisión" value={admin?.reviews} icon={<FileText size={16}/>} href="/admin/corresponsales?seccion=publications"/>
      </div>
      <h3 className="mt-5 text-lg uppercase">Producción por colaborador · últimos 30 días</h3>
      <p className="mt-1 text-xs text-muted-foreground">Hasta 10 firmas, por número de artículos originales publicados; no mide audiencia.</p>
      {!admin?.ranking ? <p className="mt-3 text-sm text-muted-foreground">Clasificación no disponible o inventario incompleto.</p> : admin.ranking.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Sin publicaciones de corresponsales en el periodo.</p> : <ol className="mt-3 space-y-2">
        {admin.ranking.map(r => <li key={r.slug} className="rounded-lg border p-2.5">
          <Link to="/mis-estadisticas" search={{firma:r.slug}} className="flex justify-between gap-3 text-sm font-semibold hover:text-primary"><span className="min-w-0 break-words">{r.name}</span><span className="tabular-nums">{number(r.published)}</span></Link>
          <div aria-hidden="true" className="mt-2 h-1.5 rounded-full bg-secondary"><div className="h-full rounded-full bg-primary" style={{width: (100*r.published/admin.ranking![0].published)+"%"}}/></div>
        </li>)}
      </ol>}
    </section>;
}
function CommercialSection({admin}: {admin:Snapshot["admin"]|undefined}) {
  return <section id="comercial" className={panel+" scroll-mt-4 p-4 sm:p-5"}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className={heading}>Centro comercial</h2><BriefcaseBusiness size={19} className="text-primary"/></div>
        <p className="mt-2 text-sm text-muted-foreground">Proyectos con patrocinador registrado: <strong>{number(admin?.sponsoredCount)}</strong>. No representa ingresos ni contratos cobrados.</p>
        <ul className="mt-3 divide-y">
          {!admin?.sponsors ? <li className="py-3 text-sm text-muted-foreground">Datos comerciales no disponibles.</li> : !admin.sponsors.length ? <li className="py-3 text-sm text-muted-foreground">No hay proyectos con patrocinador registrado.</li> : admin.sponsors.map(s => <li key={s.slug} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><div className="min-w-0 break-words"><strong>{s.sponsor}</strong><p className="text-muted-foreground">{s.name} · {s.bureau}</p></div><span className="rounded bg-secondary px-2 py-1 text-xs">{s.visible ? "Público" : "Oculto"}{s.until_day ? " · Hasta "+s.until_day : ""}</span></li>)}
        </ul>
        {admin?.sponsoredCount != null && admin.sponsoredCount > 30 && <p className="text-xs text-muted-foreground">Mostrando los primeros 30 proyectos.</p>}
        <div className="mt-3 flex flex-wrap gap-3"><Link className={linkStyle} to="/admin/corresponsales" search={{seccion:"projects"}}>Gestionar proyectos <ArrowUpRight size={14}/></Link><a className={linkStyle} href="/mediakit" target="_blank" rel="noopener noreferrer">Media kit y tarifas <ArrowUpRight size={14}/></a></div>
      </section>;
}

function AdminDashboard() {
  const { roles, user, isEditor, isAdmin } = useCurrentUser();
  const fetchSnapshot = useServerFn(getControlCenter);
  const fetchStatus = useServerFn(getNewsAutomationStatus);
  const snapshot = useQuery({
    queryKey: ["admin-articles", "control-center", user?.id, isAdmin],
    queryFn: () => fetchSnapshot(), enabled: !!user?.id,
    refetchInterval: 120_000, staleTime: 30_000,
  });
  const rss = useQuery({
    queryKey: ["news-automation"],
    queryFn: () => fetchStatus({}), enabled: !!user?.id, refetchInterval: 120_000,
  });
  const d = snapshot.isError ? undefined : snapshot.data;
  const admin = isAdmin ? d?.admin : undefined;
  const news = rss.isError ? undefined : rss.data;
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState(false);
  useEffect(() => {
    const anchor = window.location.hash.slice(1);
    if (["agenda","comercial","seo","automatizacion"].includes(anchor)) {
      const frame = requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView({block:"start"}));
      return () => cancelAnimationFrame(frame);
    }
  }, []);
  const canEdit = (a: { author_id: string | null; status?: string }) =>
    isEditor || (allowed(roles, "save") && a.author_id === user?.id && ["draft","review"].includes(a.status || ""));
  async function download() {
    if (!d || !isAdmin) return;
    setPdfBusy(true); setPdfError(false);
    try {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF();
      pdf.setFillColor(14, 32, 31); pdf.rect(0,0,210,43,"F");
      pdf.setTextColor(255,255,255); pdf.setFontSize(21); pdf.text("DELDEPORTE.COM",16,17);
      pdf.setFontSize(12); pdf.text("Informe interno de operación editorial",16,27);
      pdf.setFontSize(10); pdf.text(when(d.at) + " (Ciudad de México)",16,35);
      pdf.setTextColor(25,35,40); pdf.setFontSize(13);
      const rows: Array<[string, number | null | undefined]> = [
        ["Publicaciones de hoy",d.today], ...ARTICLE_STATES.map(s => [STATE_LABELS[s],d.counts[s]] as [string, number | null]),
        ["Programaciones vencidas",d.overdue],["Colaboradores registrados",admin?.people],
        ["Colaboradores con cuenta vinculada",admin?.linked],["Entregas de corresponsales en revisión",admin?.reviews],
        ["Invitaciones vigentes",admin?.invites],["Proyectos con patrocinador registrado",admin?.sponsoredCount],
        ["Publicaciones sociales en cola",d.social?.pending],["Publicaciones sociales fallidas",d.social?.failed],
      ];
      rows.forEach(([label,value],index) => {
        const y=57+index*12;
        if(index%2===0){pdf.setFillColor(239,245,242);pdf.rect(14,y-6,182,10,"F");}
        pdf.text(label,18,y); pdf.text(value == null ? "N/D" : number(value),190,y,{align:"right"});
      });
      pdf.setFontSize(10); pdf.text("N/D = dato no disponible; no implica cero. No incluye cifras de audiencia o ingresos.",16,238,{maxWidth:178});
      pdf.save("DelDeporte-informe-editorial.pdf");
    } catch { setPdfError(true); } finally { setPdfBusy(false); }
  }
  return <div className="mx-auto max-w-[1520px] space-y-5">
    <header className="relative overflow-hidden rounded-2xl bg-[#102521] p-5 text-white sm:p-7">
      <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-12 h-52 w-52 rotate-12 rounded-full border-[20px] border-emerald-500/10"/>
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-200"><Activity size={16}/> DelDeporte CMS</p>
          <h1 className="text-4xl uppercase sm:text-5xl">Centro de control</h1>
          <p className="mt-2 text-sm text-white/75">{d ? "Actualizado: " + when(d.at) + " · CDMX" : "Resumen de operación editorial"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => {void snapshot.refetch(); void rss.refetch();}} disabled={snapshot.isFetching || rss.isFetching} className="flex items-center gap-2 rounded-md border border-white/30 px-3 py-2 text-xs font-bold uppercase hover:bg-white/10 disabled:opacity-60"><RefreshCw size={15} className={snapshot.isFetching ? "motion-safe:animate-spin" : ""}/> Actualizar</button>
          {isAdmin && <button type="button" onClick={download} disabled={!d || pdfBusy} className="flex items-center gap-2 rounded-md border border-white/30 px-3 py-2 text-xs font-bold uppercase hover:bg-white/10 disabled:opacity-60"><Download size={16}/>{pdfBusy ? "Preparando…" : "Informe PDF"}</button>}
        </div>
      </div>
      {pdfError && <p role="alert" className="mt-3 text-sm text-red-200">No se pudo generar el PDF. Intenta de nuevo.</p>}
    </header>
    {snapshot.isError && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">No se pudo consultar el resumen. Usa Actualizar para reintentar.</p>}
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
      <Stat label="Publicados hoy" value={d?.today} icon={<Newspaper size={17}/>} href="/admin/articulos?hoy=1" featured/>
      {ARTICLE_STATES.map(s => {const Icon = icons[s]; return <Stat key={s} label={STATE_LABELS[s]} value={d?.counts[s]} icon={<Icon size={17}/>} href={"/admin/articulos?estado="+s}/>;})}
    </div>
    <section className={panel+" p-4 sm:p-5"}>
      <h2 className={heading}>Acciones rápidas</h2>
      <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        {allowed(roles,"save") && <QuickLink icon={<Pencil size={19}/>} label="Nueva noticia" href="/admin/articulos/nuevo"/>}
        <QuickLink icon={<FileText size={19}/>} label="Revisar artículos" href="/admin/articulos?estado=review"/>
        {allowed(roles,"publish") && <QuickLink icon={<Users size={19}/>} label="Colaboradores" href="/admin/corresponsales"/>}
        {allowed(roles,"instagram") && <QuickLink icon={<Share2 size={19}/>} label="Publicar en redes" href="/admin/redes"/>}
        {isAdmin && <Link to="/admin" search={{modulo:"portal"}} className="group flex min-w-0 items-center gap-2 rounded-lg border bg-card p-3 text-xs font-bold uppercase transition-colors hover:border-primary hover:bg-primary/5"><BarChart3 size={19} className="shrink-0 text-primary"/><span className="min-w-0 flex-1">Estadísticas del portal</span><ArrowUpRight size={13} className="hidden shrink-0 text-primary sm:block"/></Link>}
        {isAdmin && <QuickLink icon={<Users size={19}/>} label="Ver como colaborador" href="/mi-redaccion?vista=colaborador"/>}
      </div>
    </section>
    <section className={panel+" p-4 sm:p-5"} aria-label="Alertas y pendientes">
      <div className="flex items-center gap-2"><Bell size={18} className="text-primary"/><h2 className={heading}>Alertas y pendientes</h2></div>
      <div className="mt-3 grid gap-2 md:grid-cols-2">
        <Notice title="Artículos en revisión" value={d?.counts.review} href="/admin/articulos?estado=review"/>
        <Notice title="Programaciones vencidas" value={d?.overdue} href="/admin#agenda"/>
        {isAdmin && <Notice title="Entregas de corresponsales" value={admin?.reviews} href="/admin/corresponsales?seccion=publications"/>}
        {isAdmin && <Notice title="Invitaciones vigentes" value={admin?.invites} href="/admin/corresponsales?seccion=invites" neutral/>}
        {allowed(roles,"instagram") && <Notice title="Publicaciones en cola social" value={d?.social?.pending} href="/admin/redes" neutral/>}
        {allowed(roles,"instagram") && <Notice title="Fallos de publicación social" value={d?.social?.failed} href="/admin/redes"/>}
        <a href="#automatizacion" className="flex min-w-0 items-center justify-between gap-2 rounded-lg border p-3 text-sm hover:border-primary">
          <span className="font-medium">Motor RSS</span>
          <span className={"text-right text-xs font-bold "+(news?.alertLevel || news?.priorityAlert || news?.sourceAlerts?.length ? "text-amber-700" : "text-muted-foreground")}>{!news ? "No disponible" : news.alertLevel ? "Alerta "+news.alertLevel : news.priorityAlert || news.sourceAlerts?.length ? "Requiere revisión" : news.lastRunAt ? "Sin alertas registradas" : "Sin registro"}</span>
        </a>
      </div>
    </section>
    {isAdmin && <TeamSection admin={admin}/>}
    <div className="grid min-w-0 gap-4 xl:grid-cols-2">
      <section id="agenda" className={panel+" scroll-mt-4"}>
        <header className="flex flex-wrap items-center justify-between gap-2 border-b p-4"><h2 className={heading}>Agenda editorial</h2><CalendarClock size={19} className="text-primary"/></header>
        <p className="px-4 pt-3 text-xs text-muted-foreground">Hasta 30 próximas publicaciones o vencidas · horario de Ciudad de México.</p>
        <ul className="max-h-[420px] divide-y overflow-y-auto">
          {!d?.schedule ? <li className="p-4 text-sm text-muted-foreground">Agenda no disponible.</li> : !d.schedule.length ? <li className="p-4 text-sm text-muted-foreground">No hay publicaciones programadas.</li> : d.schedule.map(a =>
            <li key={a.id} className="flex min-w-0 flex-col gap-1 px-4 py-3">
              <span className={"text-xs font-bold uppercase "+(a.scheduled_at && a.scheduled_at < d.at ? "text-red-700" : "text-primary")}>{when(a.scheduled_at)}{a.scheduled_at && a.scheduled_at < d.at ? " · Vencida" : ""}</span>
              {isEditor ? <Link to="/admin/articulos/$id/editar" params={{id:a.id}} className="break-words text-sm font-semibold hover:text-primary">{a.title}</Link> : <span className="break-words text-sm">{a.title}</span>}
            </li>)}
        </ul>
        <a className={linkStyle+" border-t p-4"} href="/admin/articulos?estado=scheduled">Ver todos los programados <ArrowUpRight size={15}/></a>
      </section>
      <section className={panel}>
        <header className="flex flex-wrap items-center justify-between gap-2 border-b p-4"><h2 className={heading}>Actividad editorial reciente</h2><Activity size={18} className="text-primary"/></header>
        <ul className="divide-y">
          {!d?.recent ? <li className="p-4 text-sm text-muted-foreground">Actividad no disponible.</li> : !d.recent.length ? <li className="p-4 text-sm text-muted-foreground">Sin artículos.</li> : d.recent.map(a =>
            <li key={a.id} className="min-w-0 px-4 py-3">
              <div className="mb-1 flex flex-wrap items-center gap-2"><span className={"rounded px-2 py-0.5 text-[10px] font-bold uppercase "+statusColor(a.status)}>{STATE_LABELS[a.status] || a.status}</span><time className="text-xs text-muted-foreground">{when(a.updated_at)}</time></div>
              {canEdit(a) ? <Link to="/admin/articulos/$id/editar" params={{id:a.id}} className="break-words text-sm font-semibold hover:text-primary">{a.title}</Link> : <span className="break-words text-sm">{a.title}</span>}
            </li>)}
        </ul>
      </section>
    </div>
    {isAdmin && <>
      <CommercialSection admin={admin}/>
      <section id="seo" className="scroll-mt-4 space-y-2"><h2 className={heading+" flex items-center gap-2"}><Globe size={19}/> SEO y posicionamiento</h2><Growth/></section>
      <section className={panel+" p-4 sm:p-5"}>
        <h2 className={heading}>Registro de transmisiones</h2>
        <ul className="mt-3 divide-y">
          {!admin?.history ? <li className="text-sm text-muted-foreground">Registro no disponible.</li> : !admin.history.length ? <li className="text-sm text-muted-foreground">Sin eventos registrados.</li> : admin.history.map((h,i) => <li key={i} className="flex flex-wrap justify-between gap-2 py-2 text-sm"><span className="break-words">{h.bureau || "—"} · {h.action || "—"}</span><span className="text-xs text-muted-foreground">{when(h.at_time)}</span></li>)}
        </ul>
      </section>
    </>}
    <section id="automatizacion" className="scroll-mt-4 space-y-3">
      <h2 className={heading+" flex items-center gap-2"}><Activity size={19}/> Automatizaciones</h2>
      <NewsAutomation canPublish={allowed(roles,"publish")} status={rss}/>
      <SportsApiUsage/>
    </section>
    <p className="text-xs text-muted-foreground">— = consultando o dato no disponible; no equivale a cero. Los contadores de artículos son totales por estado.</p>
  </div>;
}

function Stat({label, value, icon, href, featured}: {label: string; value?: number | null; icon: ReactNode; href:string; featured?:boolean}) {
  return <a href={href} className={"group min-w-0 rounded-xl border p-3 transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary sm:p-4 "+(featured ? "border-primary/40 bg-primary/10" : "bg-background")}>
    <div className="flex justify-between gap-1 text-primary">{icon}<ArrowUpRight size={14} className="opacity-50 group-hover:opacity-100"/></div>
    <div className="mt-2 text-2xl font-extrabold tabular-nums sm:text-3xl">{number(value)}</div>
    <div className="mt-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{label}</div>
  </a>;
}
function QuickLink({ icon, label, href }: {icon: ReactNode; label:string; href:string}) {
  return <a href={href} className="group flex min-w-0 items-center gap-2 rounded-lg border bg-card p-3 text-xs font-bold uppercase transition-colors hover:border-primary hover:bg-primary/5"><span className="shrink-0 text-primary">{icon}</span><span className="min-w-0 flex-1">{label}</span><ArrowUpRight size={13} className="hidden shrink-0 text-primary sm:block"/></a>;
}
function Notice({ title, value, href, neutral }: {title:string;value?:number|null;href:string;neutral?:boolean}) {
  return <a href={href} className="flex min-w-0 items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-sm hover:border-primary"><span>{title}</span><span className={"shrink-0 rounded-md px-2 py-1 text-xs font-bold tabular-nums "+(value && !neutral ? "bg-amber-100 text-amber-900" : "bg-secondary text-foreground")}>{number(value)}</span></a>;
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
  const { data, isError, refetch } = useQuery({
    queryKey: ["sports-api-usage"],
    queryFn: () => fetchUsage({}),
    refetchInterval: 60_000,
  });
  if (!data || isError) return <p className="rounded-lg border bg-background p-4 text-sm">{isError ? "No se pudo consultar marcadores." : "Consultando marcadores…"} {isError && <button className="underline" onClick={() => refetch()}>Reintentar</button>}</p>;
  const fmt = when;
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
function NewsAutomation({ canPublish, status }: { canPublish: boolean; status: { data?: Awaited<ReturnType<typeof getNewsAutomationStatus>>; isError: boolean; refetch: () => unknown } }) {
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
  const { data, isError, refetch } = status;
  if (!data || isError) return <p className="rounded-lg border bg-background p-4 text-sm">{isError ? "No se pudo consultar el motor RSS." : "Consultando motor RSS…"} {isError && <button className="underline" onClick={() => refetch()}>Reintentar</button>}</p>;
  const fmt = when;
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
