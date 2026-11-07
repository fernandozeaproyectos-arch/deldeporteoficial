import { timingSafeEqual } from "node:crypto";

/** The scheduled publisher requires a private credential, never a public API key. */
export async function authorizedRssRequest(request: Request): Promise<boolean> {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return false;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("app_secrets")
    .select("value").eq("key", "rss_cron_token").maybeSingle();
  if (error || !data?.value) return false;
  const supplied = new TextEncoder().encode(token);
  const expected = new TextEncoder().encode(data.value);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}