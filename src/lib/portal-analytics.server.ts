import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { PUBLIC_CATEGORIES } from "./public-sections";
import {
  ranges,gaRequest,gaTotals,gaRows,gaDaily,searchTotals,searchRows,
  SEARCH_PROPERTIES,type Period,type PortalReport,type AnalyticsSource,type AudienceReport,type SearchReport,
  type GAReport,type SearchRow,
} from "./portal-analytics";

const KEY="portal_google_reporting_v1";
const OAUTH="https://oauth2.googleapis.com/token";
const SCOPE="https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/webmasters.readonly";
type ServiceAccount={client_email:string;private_key:string};
type Config={gaProperty:string;searchProperty:string;account:ServiceAccount|null};
const empty:Config={gaProperty:"",searchProperty:"",account:null};
const cache=new Map<string,{expires:number;promise:Promise<PortalReport>}>();

export async function readConfig():Promise<Config> {
  const {data,error}=await supabaseAdmin.from("app_secrets").select("value").eq("key",KEY).maybeSingle();
  if(error) throw Error("No se pudo leer la configuración privada de Google.");
  if (!data?.value) return {...empty};
  try {
    const config=JSON.parse(data.value) as Config;
    if(!validProperty(config.gaProperty)||!validSearchProperty(config.searchProperty)) throw Error();
    if(config.account && !validAccount(config.account)) throw Error();
    return config;
  } catch {throw Error("La configuración privada de Google no es válida. Vuelve a guardarla.");}
}
const validProperty=(s:unknown):s is string=>typeof s==="string"&&(/^\d{1,20}$/.test(s)||s==="");
const validSearchProperty=(s:unknown):s is string=>typeof s==="string"&&(s===""||SEARCH_PROPERTIES.some(p=>p===s));
function validAccount(v:unknown):v is ServiceAccount {
  if(!v||typeof v!=="object") return false;
  const a=v as Partial<ServiceAccount>;
  return typeof a.client_email==="string" && /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.gserviceaccount\.com$/.test(a.client_email)
    && typeof a.private_key==="string" && /^-----BEGIN PRIVATE KEY-----[\s\S]+-----END PRIVATE KEY-----\s*$/.test(a.private_key);
}
async function importKey(key:string) {
  const pem=key.replace("-----BEGIN PRIVATE KEY-----","").replace("-----END PRIVATE KEY-----","").replace(/\s/g,"");
  const bytes=Uint8Array.from(atob(pem),c=>c.charCodeAt(0));
  return crypto.subtle.importKey("pkcs8",bytes,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
}
export function configStatus(c:Config) {
  return {gaProperty:c.gaProperty,searchProperty:c.searchProperty,accountEmail:c.account?.client_email??null};
}
export async function saveConfig(input:{gaProperty:string;searchProperty:string;serviceAccountJson?:string}) {
  if(!validProperty(input.gaProperty)||!validSearchProperty(input.searchProperty)) throw Error("Revisa los identificadores de propiedad.");
  const previous=await readConfig();
  let account=previous.account;
  if(input.serviceAccountJson) {
    try {
      const a=JSON.parse(input.serviceAccountJson);
      if(a?.type!=="service_account"||!validAccount(a)) throw Error();
      await importKey(a.private_key);
      account={client_email:a.client_email,private_key:a.private_key};
    } catch {throw Error("El archivo no es una clave JSON válida de una cuenta de servicio de Google.");}
  }
  if((input.gaProperty||input.searchProperty)&&!account) throw Error("Adjunta la clave JSON de la cuenta de servicio.");
  const next:Config={gaProperty:input.gaProperty,searchProperty:input.searchProperty,account};
  const {error}=await supabaseAdmin.from("app_secrets").upsert({key:KEY,value:JSON.stringify(next),updated_at:new Date().toISOString()},{onConflict:"key"});
  if(error) throw Error("No se pudo guardar la conexión privada.");
  cache.clear();return configStatus(next);
}
export async function disconnect() {
  const {error}=await supabaseAdmin.from("app_secrets").delete().eq("key",KEY);
  if(error) throw Error("No se pudo desconectar Google.");
  cache.clear(); return configStatus(empty);
}
const b64=(bytes:Uint8Array)=>btoa(Array.from(bytes,x=>String.fromCharCode(x)).join("")).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const encode=(value:object)=>b64(new TextEncoder().encode(JSON.stringify(value)));
async function accessToken(account:ServiceAccount) {
  const now=Math.floor(Date.now()/1000);
  const unsigned=encode({alg:"RS256",typ:"JWT"})+"."+encode({iss:account.client_email,scope:SCOPE,aud:OAUTH,iat:now,exp:now+3600});
  const key=await importKey(account.private_key);
  const signature=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,new TextEncoder().encode(unsigned));
  const response=await fetch(OAUTH,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:unsigned+"."+b64(new Uint8Array(signature))}),signal:AbortSignal.timeout(12000),redirect:"error"});
  if(!response.ok) throw Error("No se pudo autorizar la cuenta de servicio de Google. Verifica que la clave siga vigente.");
  const result=await response.json() as {access_token?:string};
  if(!result.access_token) throw Error("Google no devolvió un token válido.");
  return result.access_token;
}
async function request<T>(url:string,token:string,body:object):Promise<T>{
  const r=await fetch(url,{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+token},body:JSON.stringify(body),signal:AbortSignal.timeout(12000),redirect:"error"});
  if(!r.ok) {
    if(r.status===401||r.status===403) throw Error("Google no autorizó la consulta. Habilita la API y concede acceso de lectura a la cuenta de servicio.");
    if(r.status===429) throw Error("Google indicó un límite temporal de consultas. Intenta más tarde.");
    throw Error("Google no pudo responder a la consulta ("+r.status+"). Revisa la propiedad y la API.");
  }
  return r.json() as Promise<T>;
}
const explain=(e:unknown)=>e instanceof Error&&e.message.startsWith("Google")?e.message:"No se pudo consultar Google. Revisa la conexión e inténtalo de nuevo.";
const metricNames=["totalUsers","sessions","screenPageViews","newUsers","engagementRate","userEngagementDuration","activeUsers"];
const pathFilter=(matchType:string,value:string)=>({filter:{fieldName:"pagePath",stringFilter:{matchType,value,caseSensitive:true}}});
function reportPart<T>(results:PromiseSettledResult<GAReport[]>[],group:number,index:number,parse:(report:GAReport)=>T):T|null {
  const r=results[group]; const report=r?.status==="fulfilled"?r.value[index]:undefined;
  return report?parse(report):null;
}
async function audience(config:Config,token:string,days:Period,now:Date):Promise<AudienceReport> {
  const {range,previousRange}=ranges(days,now,"America/Mexico_City",1);
  const url="https://analyticsdata.googleapis.com/v1beta/properties/"+config.gaProperty+":batchRunReports";
  const batch=async (requests:object[])=>{
    const r=await request<{reports?:GAReport[]}>(url,token,{requests});
    if(!Array.isArray(r.reports)||r.reports.length!==requests.length) throw Error("Google devolvió un informe incompleto.");
    return r.reports;
  };
  const sectionPaths=PUBLIC_CATEGORIES.map(c=>"/categoria/"+c.slug);
  const settled=await Promise.allSettled([
    batch([gaRequest(range,metricNames),gaRequest(previousRange,metricNames),gaRequest(range,["totalUsers","screenPageViews"],"date",90)]),
    batch([gaRequest(range,["totalUsers"],"country"),gaRequest(range,["totalUsers"],"city"),gaRequest(range,["sessions"],"deviceCategory"),gaRequest(range,["sessions"],"sessionDefaultChannelGroup"),gaRequest(range,["sessions"],"newVsReturning")]),
    batch([gaRequest(range,["screenPageViews"],"pagePath",15,pathFilter("BEGINS_WITH","/noticia/")),
      gaRequest(range,["screenPageViews"],"pagePath",50,{filter:{fieldName:"pagePath",inListFilter:{values:sectionPaths,caseSensitive:true}}})]),
    batch([gaRequest(range,["totalUsers"],"region"),gaRequest(range,["totalUsers"],"userAgeBracket"),gaRequest(range,["totalUsers"],"userGender")]),
  ]);
  if(settled[0].status==="rejected") throw settled[0].reason;
  const reports=settled.flatMap(r=>r.status==="fulfilled"?r.value:[]);
  return {range,previousRange,current:gaTotals(settled[0].value[0]),previous:gaTotals(settled[0].value[1]),
    daily:reportPart(settled,0,2,gaDaily),countries:reportPart(settled,1,0,gaRows),cities:reportPart(settled,1,1,gaRows),
    devices:reportPart(settled,1,2,gaRows),channels:reportPart(settled,1,3,gaRows),returning:reportPart(settled,1,4,gaRows),
    articles:reportPart(settled,2,0,gaRows),sections:reportPart(settled,2,1,gaRows),
    regions:reportPart(settled,3,0,gaRows),
    ages:reportPart(settled,3,1,r=>gaRows(r).filter(x=>x.label!=="unknown")),
    genders:reportPart(settled,3,2,r=>gaRows(r).filter(x=>x.label!=="unknown")),
    partial:settled.slice(0,3).some(s=>s.status==="rejected")||reports.some(r=>r.metadata?.subjectToThresholding||r.metadata?.dataLossFromOtherRow||r.metadata?.samplingMetadatas?.length),
  };
}
async function search(config:Config,token:string,days:Period,now:Date):Promise<SearchReport> {
  const {range,previousRange}=ranges(days,now,"America/Los_Angeles",3);
  const url="https://www.googleapis.com/webmasters/v3/sites/"+encodeURIComponent(config.searchProperty)+"/searchAnalytics/query";
  const run=async (r:typeof range,dimensions:string[]=[],rowLimit=15)=>{
    const result=await request<{rows?:SearchRow[]}>(url,token,{...r,dimensions,rowLimit,type:"web",dataState:"final"});
    return result.rows??[];
  };
  const results=await Promise.allSettled([run(range),run(previousRange),run(range,["date"],90),run(range,["query"]),run(range,["page"])]);
  if(results[0].status==="rejected") throw results[0].reason;
  const get=(i:number)=>results[i].status==="fulfilled"? (results[i] as PromiseFulfilledResult<SearchRow[]>).value : null;
  const previous=get(1),daily=get(2),queries=get(3),pages=get(4);
  return {range,previousRange,current:searchTotals(results[0].value),previous:previous?searchTotals(previous):null,
    daily:daily?daily.flatMap(r=>r.keys?.[0]?[{date:r.keys[0],clicks:r.clicks,impressions:r.impressions}]:[]):null,
    queries:queries?searchRows(queries):null,pages:pages?searchRows(pages):null};
}
async function load(config:Config,period:Period):Promise<PortalReport> {
  const now=new Date();
  const no={status:"unconfigured",message:"Conecta una propiedad de Google para consultar sus informes."} as const;
  const output:PortalReport={at:now.toISOString(),period,analytics:no,search:no};
  if(!config.account||(!config.gaProperty&&!config.searchProperty))return output;
  let token:string;
  try{token=await accessToken(config.account);}catch{
    const error={status:"error",message:"No se pudo autorizar la cuenta de servicio. Revisa la clave JSON y sus permisos."} as const;
    if(config.gaProperty)output.analytics=error;if(config.searchProperty)output.search=error;return output;
  }
  async function source<T>(fn:()=>Promise<T>):Promise<AnalyticsSource<T>> {
    try{return {status:"ok",data:await fn()};}catch(e){return {status:"error",message:explain(e)};}
  }
  const [ga,gsc]=await Promise.all([config.gaProperty?source(()=>audience(config,token,period,now)):no,config.searchProperty?source(()=>search(config,token,period,now)):no]);
  return {...output,analytics:ga,search:gsc};
}
export async function portalReport(period:Period) {
  const config=await readConfig();
  const hash=b64(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(config)))));
  const key=hash+":"+period;const now=Date.now();const hit=cache.get(key);
  if(hit&&hit.expires>now)return hit.promise;
  // Coalesce repeated views; no external requests on each page visit.
  for(const [k,v] of cache)if(v.expires<=now)cache.delete(k);
  if(cache.size>=12)cache.delete(cache.keys().next().value!);
  const promise=load(config,period);
  cache.set(key,{expires:now+300000,promise});
  promise.catch(()=>cache.delete(key));
  return promise;
}
