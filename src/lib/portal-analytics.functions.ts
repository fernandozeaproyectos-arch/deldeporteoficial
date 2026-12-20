import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAction } from "./editorial-access";
import { z } from "zod";
import { SEARCH_PROPERTIES } from "./portal-analytics";

export const portalAnalyticsConfig = createServerFn({method:"POST"})
  .middleware([requireSupabaseAuth])
  .handler(async ({context})=>{
    await requireAction(context,"portalAnalytics");
    const m=await import("./portal-analytics.server");
    return m.configStatus(await m.readConfig());
  });
export const savePortalAnalyticsConfig = createServerFn({method:"POST"})
  .middleware([requireSupabaseAuth])
  .inputValidator((input:unknown)=>z.object({
    gaProperty:z.string().trim().regex(/^(?:\d{1,20})?$/),
    searchProperty:z.union([z.literal(""),z.enum(SEARCH_PROPERTIES)]),
    serviceAccountJson:z.string().max(20000).optional(),
  }).strict().parse(input))
  .handler(async ({context,data})=>{
    await requireAction(context,"portalAnalytics");
    const m=await import("./portal-analytics.server");
    return m.saveConfig(data);
  });
export const disconnectPortalAnalytics = createServerFn({method:"POST"})
  .middleware([requireSupabaseAuth])
  .handler(async ({context})=>{
    await requireAction(context,"portalAnalytics");
    const m=await import("./portal-analytics.server");
    return m.disconnect();
  });
export const getPortalAnalytics = createServerFn({method:"POST"})
  .middleware([requireSupabaseAuth])
  .inputValidator((input:unknown)=>z.object({period:z.union([z.literal(7),z.literal(30),z.literal(90)])}).strict().parse(input))
  .handler(async ({context,data})=>{
    await requireAction(context,"portalAnalytics");
    const m=await import("./portal-analytics.server");
    return m.portalReport(data.period);
  });
