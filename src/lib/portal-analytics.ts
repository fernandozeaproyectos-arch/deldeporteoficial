export const PERIODS = [7, 30, 90] as const;
export type Period = (typeof PERIODS)[number];
export type DateRange = { startDate: string; endDate: string };
export type MetricRow = { label: string; value: number };
export type Audience = {
  users: number | null; sessions: number | null; views: number | null; newUsers: number | null;
  engagementRate: number | null; engagementSeconds: number | null;
};
export type SearchTotals = { clicks: number|null; impressions: number|null; ctr: number|null; position: number | null };
export type DailyAudience = { date: string; users: number; views: number };
export type DailySearch = { date: string; clicks: number; impressions: number };
export type AnalyticsSource<T> = { status:"unconfigured"|"error"; message:string } | { status:"ok"; data:T };
export type AudienceReport = {
  range:DateRange; previousRange:DateRange; current:Audience; previous:Audience;
  daily:DailyAudience[]|null; countries:MetricRow[]|null; cities:MetricRow[]|null;
  devices:MetricRow[]|null; channels:MetricRow[]|null; returning:MetricRow[]|null;
  articles:MetricRow[]|null; sections:MetricRow[]|null; partial:boolean;
  /** Estado o región, y datos demográficos (solo con Google Signals activado y suficientes usuarios). */
  regions?:MetricRow[]|null; ages?:MetricRow[]|null; genders?:MetricRow[]|null;
};
export type SearchReport = {
  range:DateRange; previousRange:DateRange; current:SearchTotals; previous:SearchTotals|null;
  daily:DailySearch[]|null; queries:MetricRow[]|null; pages:MetricRow[]|null;
};
export type PortalReport = { at:string; period:Period; analytics:AnalyticsSource<AudienceReport>; search:AnalyticsSource<SearchReport> };
export const SEARCH_PROPERTIES = ["sc-domain:deldeporte.com","https://deldeporte.com/","https://www.deldeporte.com/"] as const;
export function ranges(days:Period, now:Date, zone:string, lag:number) {
  const parts = new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  const get = (key:string)=>Number(parts.find(p=>p.type===key)?.value);
  const base=Date.UTC(get("year"),get("month")-1,get("day"));
  const date=(offset:number)=>new Date(base+offset*86400000).toISOString().slice(0,10);
  return {range:{startDate:date(-lag-days+1),endDate:date(-lag)},previousRange:{startDate:date(-lag-2*days+1),endDate:date(-lag-days)}};
}
export function finite(value:unknown):number|null {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
  const n=Number(value); return Number.isFinite(n) && n>=0 ? n : null;
}
export function change(current:number|null|undefined,previous:number|null|undefined) {
  return current==null || previous==null || previous===0 ? null : (current-previous)*100/previous;
}
export type GARow = { dimensionValues?:{value?:string}[]; metricValues?:{value?:string}[] };
export type GAReport = {rows?:GARow[]; metadata?:{subjectToThresholding?:boolean;dataLossFromOtherRow?:boolean;samplingMetadatas?:unknown[]}};
export function gaTotals(report:GAReport):Audience {
  const r=report.rows?.[0]?.metricValues ?? [];
  const v=(i:number)=>report.rows?.length ? finite(r[i]?.value) : null;
  const active=v(6), duration=v(5);
  return {users:v(0),sessions:v(1),views:v(2),newUsers:v(3),engagementRate:v(4),
    engagementSeconds:active && duration!=null ? duration/active : active===0 ? 0 : null};
}
export function gaRows(report:GAReport):MetricRow[] {
  return (report.rows??[]).flatMap(r=>{
    const label=r.dimensionValues?.[0]?.value;const value=finite(r.metricValues?.[0]?.value);
    return label && value!==null ? [{label,value}] : [];
  });
}
export function gaDaily(report:GAReport):DailyAudience[] {
  return (report.rows??[]).flatMap(r=>{
    const date=r.dimensionValues?.[0]?.value??"";
    const users=finite(r.metricValues?.[0]?.value),views=finite(r.metricValues?.[1]?.value);
    return /^\d{8}$/.test(date)&&users!==null&&views!==null ? [{date:date.slice(0,4)+"-"+date.slice(4,6)+"-"+date.slice(6),users,views}]:[];
  });
}
export type SearchRow = {keys?:string[];clicks:number;impressions:number;ctr:number;position:number};
export function searchTotals(rows:SearchRow[]):SearchTotals {
  const r=rows[0];
  return r ? {clicks:r.clicks,impressions:r.impressions,ctr:r.ctr,position:r.impressions>0?r.position:null} :
    {clicks:null,impressions:null,ctr:null,position:null};
}
export function searchRows(rows:SearchRow[]):MetricRow[] {
  return rows.flatMap(r=>r.keys?.[0]&&finite(r.clicks)!==null?[{label:r.keys[0],value:r.clicks}]:[]);
}
/** Explicitly omit private/admin routes and other hosts from GA reporting. */
export const PUBLIC_WEB_FILTER = {andGroup:{expressions:[
  {filter:{fieldName:"hostName",inListFilter:{values:["deldeporte.com","www.deldeporte.com"],caseSensitive:false}}},
  {notExpression:{filter:{fieldName:"pagePath",stringFilter:{matchType:"PARTIAL_REGEXP",value:"^/(admin|mi-redaccion|mis-estadisticas|auth|api|buscar|chat|[.]lovable)(/|$)",caseSensitive:false}}}},
]}};
export function gaRequest(range:DateRange,metrics:string[],dimension?:string,limit=12,extraFilter?:object) {
  return {
    dateRanges:[range],metrics:metrics.map(name=>({name})),
    ...(dimension?{dimensions:[{name:dimension}],limit:String(limit),orderBys:[dimension==="date"?{dimension:{dimensionName:"date"}}:{metric:{metricName:metrics[0]},desc:true}]}:{}),
    dimensionFilter:extraFilter?{andGroup:{expressions:[PUBLIC_WEB_FILTER,extraFilter]}}:PUBLIC_WEB_FILTER,
  };
}
