import { useState,useRef } from "react";
import { useQuery,useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AreaChart,Area,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis } from "recharts";
import { Activity,BarChart3,RefreshCw,Download,Settings,ExternalLink,ShieldCheck } from "lucide-react";
import { getPortalAnalytics,portalAnalyticsConfig,savePortalAnalyticsConfig,disconnectPortalAnalytics } from "@/lib/portal-analytics.functions";
import { GA_REPORTS,gaReportUrl } from "@/lib/ga-links";
import { PERIODS,SEARCH_PROPERTIES,change,type Period,type MetricRow,type DateRange } from "@/lib/portal-analytics";

const panel="min-w-0 rounded-xl border bg-background p-4 sm:p-5";
const title="text-xl font-display uppercase";
const fmt=(n:number|null|undefined,digits=0)=>n==null?"—":new Intl.NumberFormat("es-MX",{maximumFractionDigits:digits}).format(n);
const percent=(n:number|null|undefined)=>n==null?"—":fmt(n*100,1)+"%";
const duration=(n:number|null|undefined)=>n==null?"—":Math.floor(n/60)+"m "+Math.floor(n%60)+"s";
const rangeLabel=(r:DateRange)=>r.startDate+" a "+r.endDate;
type Config=Awaited<ReturnType<typeof portalAnalyticsConfig>>;

export function PortalAnalytics({userId}:{userId?:string}){
  const fetchConfig=useServerFn(portalAnalyticsConfig), fetchReport=useServerFn(getPortalAnalytics);
  const [period,setPeriod]=useState<Period>(30);
  const [showSettings,setShowSettings]=useState(false);
  const [pdfBusy,setPdfBusy]=useState(false);
  const [pdfError,setPdfError]=useState(false);
  const queryClient=useQueryClient();
  const config=useQuery({queryKey:["portal-google-config",userId],queryFn:()=>fetchConfig(),enabled:!!userId,retry:false,gcTime:0});
  const configured=!!config.data?.accountEmail&&!!(config.data.gaProperty||config.data.searchProperty);
  const report=useQuery({queryKey:["portal-analytics",userId,period],queryFn:()=>fetchReport({data:{period}}),enabled:!!userId&&configured,retry:false,staleTime:300000,gcTime:0});
  const d=!configured||report.isError?undefined:report.data;
  const ga=d?.analytics.status==="ok"?d.analytics.data:undefined;
  const gsc=d?.search.status==="ok"?d.search.data:undefined;
  async function refreshConfig(){
    await queryClient.invalidateQueries({queryKey:["portal-google-config",userId]});
    await queryClient.invalidateQueries({queryKey:["portal-analytics",userId]});
  }
  async function pdf(){
    if(!d||(!ga&&!gsc))return;
    setPdfBusy(true);setPdfError(false);
    try {
      const {jsPDF}=await import("jspdf");
      const doc=new jsPDF();
      doc.setFillColor(16,37,33);doc.rect(0,0,210,38,"F");
      doc.setTextColor(255,255,255);doc.setFontSize(20);doc.text("DELDEPORTE.COM",15,17);
      doc.setFontSize(12);doc.text("Informe de audiencia y búsqueda · "+period+" días",15,28);
      doc.setTextColor(30,42,39);let y=48;
      const section=(name:string,range:DateRange,rows:[string,string][])=>{
        doc.setFontSize(14);doc.text(name,15,y);y+=7;doc.setFontSize(10);doc.text(rangeLabel(range),15,y);y+=9;
        for(const [label,value] of rows){doc.setFontSize(11);doc.text(label,15,y);doc.text(value,195,y,{align:"right"});y+=8;}
        y+=6;
      };
      if (ga) section("Google Analytics 4",ga.range,[["Usuarios",fmt(ga.current.users)],["Sesiones",fmt(ga.current.sessions)],["Vistas de página",fmt(ga.current.views)],["Usuarios nuevos",fmt(ga.current.newUsers)],["Tasa de interacción",percent(ga.current.engagementRate)],["Tiempo medio de interacción por usuario activo",duration(ga.current.engagementSeconds)]]);
      if (gsc) section("Google Search Console",gsc.range,[["Clics",fmt(gsc.current.clicks)],["Impresiones",fmt(gsc.current.impressions)],["CTR",percent(gsc.current.ctr)],["Posición media",fmt(gsc.current.position,1)]]);
      doc.setFontSize(9);doc.text("Fuentes: informes de Google. Cada fuente utiliza su propio intervalo de fechas. "+(ga?.partial?"GA4 puede contener datos parciales o sujetos a umbrales. ":"")+(!ga||!gsc?"Una fuente no está disponible. ":"")+"No incluye estimaciones ni ingresos.",15,y,{maxWidth:180});
      doc.save("DelDeporte-estadisticas-"+period+"-dias.pdf");
    }catch{setPdfError(true);}finally{setPdfBusy(false);}
  }
  if(!userId)return <p role="status">Comprobando sesión…</p>;
  return <div className="space-y-5">
    <section className={panel+" flex flex-wrap items-center justify-between gap-3"}>
      <div className="flex flex-wrap gap-2" aria-label="Periodo del informe">{PERIODS.map(n=><button key={n} type="button" aria-pressed={period===n} onClick={()=>setPeriod(n)} className={"rounded-lg border px-3 py-2 text-sm font-bold uppercase "+(period===n?"border-primary bg-primary text-primary-foreground":"hover:border-primary")}>{n} días</button>)}</div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold" onClick={()=>setShowSettings(s=>!s)}><Settings size={16}/> Conexiones</button>
        <button type="button" className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50" disabled={!configured||report.isFetching} onClick={()=>void report.refetch()}><RefreshCw size={16}/> Actualizar</button>
        <button type="button" className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50" disabled={(!ga&&!gsc)||pdfBusy} onClick={pdf}><Download size={16}/> Informe PDF</button>
      </div>
      {pdfError&&<p role="alert" className="w-full text-sm text-red-700">No se pudo generar el informe PDF.</p>}
    </section>
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={title+" flex items-center gap-2"}><BarChart3 size={20} className="text-primary"/> Google Analytics</h2>
        <a href={gaReportUrl(config.data?.gaProperty,"reports/intelligenthome")} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-primary underline">Abrir Google Analytics <ExternalLink size={14}/></a>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {GA_REPORTS.map(r=><a key={r.key} href={gaReportUrl(config.data?.gaProperty,r.path)} target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center justify-between gap-2 rounded-lg border p-3 text-sm font-semibold transition-colors hover:border-primary hover:bg-primary/5"><span>{r.label}</span><ExternalLink size={14} className="shrink-0 text-primary"/></a>)}
      </div>
      {!config.data?.gaProperty&&<p className="mt-2 text-xs text-muted-foreground">Guarda el ID numérico de la propiedad en «Conexiones» para que cada botón abra directamente su informe.</p>}
    </section>
    {config.isPending&&<p role="status" className={panel}>Consultando configuración…</p>}
    {config.isError&&<p role="alert" className={panel}>No se pudo consultar la configuración. <button onClick={()=>void config.refetch()} className="font-bold text-primary underline">Reintentar</button></p>}
    {config.data&&(showSettings||!configured)&&<ConnectionForm key={config.data.gaProperty+"|"+config.data.searchProperty+"|"+config.data.accountEmail} config={config.data} onChange={refreshConfig}/>}
    {!configured&&config.data&&<section className={panel}>
      <div className="flex items-center gap-2"><BarChart3 className="text-primary" size={22}/><h2 className={title}>Datos de audiencia pendientes de conexión</h2></div>
      <p className="mt-2 text-sm text-muted-foreground">Configura GA4 y Search Console para consultar estadísticas reales. No se muestran datos estimados.</p>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">{["Usuarios","Sesiones","Vistas de página","Clics","Impresiones","CTR"].map(label=><Tile key={label} label={label} value="—"/>)}</div>
    </section>}
    {configured&&report.isPending&&<p role="status" className={panel}>Consultando informes de Google…</p>}
    {configured&&report.isError&&<p role="alert" className={panel}>No se pudo obtener el informe. <button onClick={()=>void report.refetch()} className="font-bold text-primary underline">Reintentar</button></p>}
    {d&&<p className="text-xs text-muted-foreground">Consulta: {new Date(d.at).toLocaleString("es-MX")} · Actualizaciones almacenadas hasta cinco minutos para evitar solicitudes repetidas.</p>}
    {d&&d.analytics.status!=="ok"&&<SourceNotice name="Google Analytics 4" message={d.analytics.message}/>}
    {ga&&<>
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className={title+" flex items-center gap-2"}><Activity size={20} className="text-primary"/> Audiencia del portal · GA4</h2><span className="text-xs text-muted-foreground">{rangeLabel(ga.range)}</span></div>
        <p className="mt-2 text-xs text-muted-foreground">DelDeporte.com, excluidas rutas privadas. Comparación: {rangeLabel(ga.previousRange)}. Los usuarios diarios no se suman para calcular usuarios únicos del periodo.</p>
        {ga.partial&&<p className="mt-2 rounded border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">Google limitó o no devolvió algunos informes. Los datos incompletos no se interpretan como cero.</p>}
        <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-3">
          <Tile label="Usuarios" value={fmt(ga.current.users)} delta={change(ga.current.users,ga.previous.users)}/>
          <Tile label="Sesiones" value={fmt(ga.current.sessions)} delta={change(ga.current.sessions,ga.previous.sessions)}/>
          <Tile label="Vistas de página" value={fmt(ga.current.views)} delta={change(ga.current.views,ga.previous.views)}/>
          <Tile label="Usuarios nuevos" value={fmt(ga.current.newUsers)} delta={change(ga.current.newUsers,ga.previous.newUsers)}/>
          <Tile label="Tasa de interacción" value={percent(ga.current.engagementRate)} comparison={percent(ga.previous.engagementRate)}/>
          <Tile label="Interacción por usuario activo" value={duration(ga.current.engagementSeconds)} comparison={duration(ga.previous.engagementSeconds)}/>
        </div>
        <Trend label="Evolución diaria de audiencia" data={ga.daily} series={[{key:"users",name:"Usuarios",color:"#147b57"},{key:"views",name:"Vistas",color:"#2563eb"}]}/>
      </section>
      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <Rank label="Países · usuarios" rows={ga.countries}/><Rank label="Estados o regiones · usuarios" rows={ga.regions??null}/>
        <Rank label="Ciudades · usuarios" rows={ga.cities}/>
        <Rank label="Edad · usuarios" rows={ga.ages??null} empty="Sin datos de edad: activa Google Signals en Analytics y espera a tener más visitas."/>
        <Rank label="Género · usuarios" rows={ga.genders??null} empty="Sin datos de género: activa Google Signals en Analytics y espera a tener más visitas."/>
        <Rank label="Dispositivos · sesiones" rows={ga.devices}/><Rank label="Canales de tráfico · sesiones" rows={ga.channels}/>
        <Rank label="Nuevos y recurrentes · sesiones" rows={ga.returning}/><Rank label="Secciones del portal · vistas de sus páginas" rows={ga.sections}/>
        <Rank label="Noticias más vistas · páginas de noticias" rows={ga.articles} wide/>
      </div>
    </>}
    {d&&d.search.status!=="ok"&&<SourceNotice name="Google Search Console" message={d.search.message}/>}
    {gsc&&<>
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className={title+" flex items-center gap-2"}><BarChart3 size={20} className="text-primary"/> Rendimiento en Google</h2><span className="text-xs text-muted-foreground">{rangeLabel(gsc.range)}</span></div>
        <p className="mt-2 text-xs text-muted-foreground">Búsqueda web, datos finalizados; comparación: {rangeLabel(gsc.previousRange)}. Se excluyen los últimos días por el retraso de Search Console.</p>
        <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Tile label="Clics" value={fmt(gsc.current.clicks)} delta={change(gsc.current.clicks,gsc.previous?.clicks)}/>
          <Tile label="Impresiones" value={fmt(gsc.current.impressions)} delta={change(gsc.current.impressions,gsc.previous?.impressions)}/>
          <Tile label="CTR" value={percent(gsc.current.ctr)} comparison={percent(gsc.previous?.ctr)}/><Tile label="Posición media" value={fmt(gsc.current.position,1)} comparison={fmt(gsc.previous?.position,1)}/>
        </div>
        <Trend label="Evolución diaria de clics" data={gsc.daily} series={[{key:"clicks",name:"Clics",color:"#147b57"}]}/>
        <Trend label="Evolución diaria de impresiones" data={gsc.daily} series={[{key:"impressions",name:"Impresiones",color:"#2563eb"}]}/>
      </section>
      <div className="grid gap-4 xl:grid-cols-2"><Rank label="Consultas principales · clics" rows={gsc.queries}/><Rank label="Páginas principales · clics" rows={gsc.pages}/></div>
    </>}
  </div>;
}
function SourceNotice({name,message}:{name:string;message:string}){
  return <section className={panel}><h2 className={title}>{name}</h2><p role="status" className="mt-2 text-sm text-muted-foreground">{message}</p></section>;
}
function Tile({label,value,delta,comparison}:{label:string;value:string;delta?:number|null;comparison?:string}){
  return <div className="min-w-0 rounded-lg border bg-card p-3 sm:p-4"><p className="text-xs font-bold uppercase text-muted-foreground">{label}</p><p className="mt-2 break-words text-2xl font-extrabold tabular-nums sm:text-3xl">{value}</p>{delta!=null&&<p className={"mt-1 text-xs font-semibold "+(delta>=0?"text-emerald-700":"text-red-700")}>{delta>=0?"+":""}{fmt(delta,1)}% vs. periodo anterior</p>}{comparison&&comparison!=="—"&&<p className="mt-1 text-xs text-muted-foreground">Anterior: {comparison}</p>}</div>;
}
function Trend({label,data,series}:{label:string;data:object[]|null;series:{key:string;name:string;color:string}[]}){
  return <div className="mt-5 min-w-0"><h3 className="mb-2 text-sm font-bold uppercase">{label}</h3>
    {!data?<p className="text-sm text-muted-foreground">Serie no disponible.</p>:!data.length?<p className="text-sm text-muted-foreground">No hay registros para el periodo.</p>:<>
      <div className="h-56 w-full min-w-0" role="img" aria-label={label}><ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{top:8,right:12,bottom:0,left:0}}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)"/><XAxis dataKey="date" tickFormatter={v=>String(v).slice(5)} tick={{fontSize:10}} minTickGap={24}/><YAxis tick={{fontSize:10}} width={48} tickFormatter={n=>new Intl.NumberFormat("es-MX",{notation:"compact"}).format(n)}/><Tooltip formatter={v=>fmt(Number(v))}/>{series.map(s=><Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} fill={s.color} fillOpacity={0.12} strokeWidth={2} connectNulls={false}/>)}</AreaChart></ResponsiveContainer></div>
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">{series.map(s=><span key={s.key} className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{background:s.color}}/>{s.name}</span>)}</div>
    </>}
  </div>;
}
function Rank({label,rows,wide,empty}:{label:string;rows:MetricRow[]|null;wide?:boolean;empty?:string}){
  const max=Math.max(1,...(rows??[]).map(r=>r.value));
  const names:Record<string,string>={mobile:"Celular",desktop:"Computadora",tablet:"Tableta",new:"Nuevas",returning:"Recurrentes",Direct:"Directo","Organic Search":"Búsqueda orgánica","Organic Social":"Redes orgánicas","Referral":"Referencias","Paid Search":"Búsqueda pagada","Paid Social":"Redes pagadas",male:"Hombres",female:"Mujeres","65+":"65 o más"};
  return <section className={panel+(wide?" xl:col-span-2":"")}><h3 className={title}>{label}</h3>
    {!rows?<p className="mt-3 text-sm text-muted-foreground">{empty??"Informe no disponible."}</p>:!rows.length?<p className="mt-3 text-sm text-muted-foreground">{empty??"Sin registros en este periodo."}</p>:<ol className="mt-4 space-y-3">{rows.map((r,i)=><li key={i} className="min-w-0"><div className="flex items-start justify-between gap-3 text-sm"><span className="min-w-0 break-all">{names[r.label]??r.label}</span><strong className="shrink-0 tabular-nums">{fmt(r.value)}</strong></div><div className="mt-1 h-1.5 rounded-full bg-secondary" aria-hidden="true"><div className="h-full rounded-full bg-primary" style={{width:100*r.value/max+"%"}}/></div></li>)}</ol>}
  </section>;
}
function ConnectionForm({config,onChange}:{config:Config;onChange:()=>Promise<void>}){
  const save=useServerFn(savePortalAnalyticsConfig),disconnect=useServerFn(disconnectPortalAnalytics);
  const [ga,setGa]=useState(config.gaProperty),[search,setSearch]=useState(config.searchProperty);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[failed,setFailed]=useState(false);
  const file=useRef<HTMLInputElement>(null);
  async function submit(e:React.FormEvent){
    e.preventDefault();setBusy(true);setMessage("");setFailed(false);
    try {
      const f=file.current?.files?.[0];
      if(f&&f.size>20000)throw Error("El archivo JSON es demasiado grande.");
      const serviceAccountJson=f?await f.text():undefined;
      if(file.current)file.current.value="";
      await save({data:{gaProperty:ga.trim(),searchProperty:search as typeof SEARCH_PROPERTIES[number]|"",serviceAccountJson}});
      await onChange();setMessage("Configuración guardada. Consulta el informe para verificar permisos.");
    } catch(e) {setFailed(true);setMessage(e instanceof Error&&e.message.length<180?e.message:"No se pudo guardar la conexión.");}
    finally {setBusy(false);}
  }
  async function remove(){
    if(!confirm("¿Desconectar Google y eliminar la clave guardada del CMS? No se borrarán datos de Google."))return;
    setBusy(true);setFailed(false);setMessage("");
    try{await disconnect();await onChange();setMessage("Conexión eliminada.");}catch{setFailed(true);setMessage("No se pudo desconectar.");}finally{setBusy(false);}
  }
  return <section className={panel}>
    <h2 className={title+" flex items-center gap-2"}><ShieldCheck size={20} className="text-primary"/> Conexión privada con Google</h2>
    <p className="mt-2 text-sm text-muted-foreground">Usa una cuenta de servicio con acceso de solo lectura. Las claves se guardan únicamente en la tabla privada del servidor, nunca se muestran en el CMS.</p>
    {config.accountEmail&&<p className="mt-2 break-all text-sm">Cuenta guardada: <strong>{config.accountEmail}</strong></p>}
    <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1 text-sm font-semibold">ID numérico de propiedad GA4<input value={ga} onChange={e=>setGa(e.target.value)} inputMode="numeric" pattern="[0-9]*" maxLength={20} placeholder="ID de propiedad (no G-XXXX)" className="min-w-0 rounded-lg border bg-background px-3 py-2 font-normal"/></label>
      <label className="grid gap-1 text-sm font-semibold">Propiedad de Search Console<select value={search} onChange={e=>setSearch(e.target.value)} className="min-w-0 rounded-lg border bg-background px-3 py-2 font-normal"><option value="">Sin conectar</option>{SEARCH_PROPERTIES.map(p=><option key={p} value={p}>{p}</option>)}</select></label>
      <label className="grid min-w-0 gap-1 text-sm font-semibold sm:col-span-2">Archivo JSON de cuenta de servicio {config.accountEmail?"(solo si deseas reemplazarlo)":""}<input ref={file} type="file" accept=".json,application/json" className="min-w-0 rounded-lg border p-2 font-normal"/></label>
      <div className="flex flex-wrap gap-2 sm:col-span-2"><button disabled={busy} type="submit" className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50">{busy?"Procesando…":"Guardar conexión"}</button>{config.accountEmail&&<button disabled={busy} type="button" onClick={remove} className="rounded-lg border px-4 py-2 text-sm font-semibold">Desconectar</button>}</div>
    </form>
    {message&&<p role="status" className={"mt-3 text-sm "+(failed?"text-red-700":"text-primary")}>{message}</p>}
    <details className="mt-4 rounded-lg border bg-card p-3 text-sm"><summary className="cursor-pointer font-semibold">Cómo conectar Google por primera vez</summary>
      <ol className="ml-5 mt-2 list-decimal space-y-2 text-muted-foreground">
        <li>En <a className="text-primary underline" href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer">Google Cloud <ExternalLink size={12} className="inline"/></a>, habilita Google Analytics Data API y Google Search Console API; crea una cuenta de servicio y descarga su clave JSON.</li>
        <li>En <a className="text-primary underline" href="https://analytics.google.com/" target="_blank" rel="noopener noreferrer">Google Analytics</a>, asigna a esa cuenta el rol Lector (Viewer) en la propiedad GA4 y copia el ID numérico.</li>
        <li>En <a className="text-primary underline" href="https://search.google.com/search-console/" target="_blank" rel="noopener noreferrer">Search Console</a>, da acceso de lectura a la cuenta de servicio en la propiedad del portal.</li>
        <li>Selecciona las propiedades y adjunta el archivo directamente aquí. No compartas la clave por chat o correo.</li>
      </ol>
    </details>
  </section>;
}
