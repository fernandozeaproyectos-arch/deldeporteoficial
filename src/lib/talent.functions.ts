import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAction } from "./editorial-access";

const origins = ["portada","articulo","quienes-somos","corresponsales","footer","directo"] as const;
const states = ["nueva","revision","entrevista","seleccionado","no_seleccionado","incorporado"] as const;
const field = (max: number, min = 0) => z.string().trim().min(min).max(max);
const application = z.object({
 name: field(120,2), email: z.string().trim().email().max(254).transform(v=>v.toLowerCase()),
 phone: field(40), country: field(100,2), city: field(100,2), university: field(160),
 career: field(160), academic: field(100), area: field(100,2), sports: field(200),
 availability: field(100), modality: field(100), portfolio: field(500).refine(v=>!v || /^https:\/\//i.test(v)),
 motivation: field(2000,20), origin: z.enum(origins), consent: z.literal(true), website: z.literal("")
}).strict();
const settings = z.object({enabled:z.boolean(),headline:field(180,5),placements:z.array(z.enum(origins)).max(6),closes_on:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()}).strict();
async function db() {
 const {supabaseAdmin} = await import("@/integrations/supabase/client.server");
 // Temporary until generated Supabase types are refreshed after the approved migration.
 return supabaseAdmin as any;
}
export const getTalentSettings = createServerFn({method:"GET"}).handler(async()=>{
 const {data,error}=await (await db()).from("talent_settings").select("enabled,headline,placements,closes_on").eq("id",1).single();
 if(error || !data) return {enabled:false,headline:"",placements:[],closes_on:null};
 return {...data,enabled:data.enabled && (!data.closes_on || data.closes_on>=new Date().toISOString().slice(0,10))} as z.infer<typeof settings>;
});
export const submitTalent = createServerFn({method:"POST"}).inputValidator((v:unknown)=>application.parse(v)).handler(async({data})=>{
 const client=await db();
 const {data:config,error:configError}=await client.from("talent_settings").select("enabled,closes_on").eq("id",1).single();
 if(configError || !config?.enabled || (config.closes_on && config.closes_on<new Date().toISOString().slice(0,10))) throw new Error("Convocatoria no disponible");
 const {website,...record}=data;
 const {data:accepted,error}=await client.rpc("submit_talent_application",{payload:record});
 if(error || !accepted) throw new Error("No se pudo registrar la solicitud");
 return {ok:true};
});
export const listTalent = createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 await requireAction(context,"roles");
 const client=await db();
 const [a,b]=await Promise.all([client.from("talent_applications").select("*").order("created_at",{ascending:false}).limit(500),client.from("talent_settings").select("enabled,headline,placements,closes_on").eq("id",1).single()]);
 if(a.error || b.error) throw new Error("No se pudo cargar Talento");
 return {rows:a.data,settings:b.data};
});
export const updateTalent = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({id:z.string().uuid(),status:z.enum(states),notes:field(4000)}).parse(v)).handler(async({context,data})=>{
 await requireAction(context,"roles");
 const {id,...patch}=data;
 const {error}=await (await db()).from("talent_applications").update(patch).eq("id",id);
 if(error) throw new Error("No se pudo guardar");
 return {ok:true};
});
export const saveTalentSettings = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>settings.parse(v)).handler(async({context,data})=>{
 await requireAction(context,"roles");
 const {error}=await (await db()).from("talent_settings").update(data).eq("id",1);
 if(error) throw new Error("No se pudo guardar");
 return {ok:true};
});
