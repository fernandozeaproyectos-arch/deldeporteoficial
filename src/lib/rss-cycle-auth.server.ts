import { jobKeys, jobToken } from "./job-credentials";
import { timingSafeEqual } from "node:crypto";

/** The scheduled publisher requires a private credential, never a public API key. */
export async function authorizedRssRequest(request: Request): Promise<boolean> {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return false;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const keys = jobKeys(new URL(request.url).pathname.replace(/\/$/, ""));
  const { data, error } = await supabaseAdmin
    .from("app_secrets")
    .select("key,value")
    .in("key", keys);
  if (error || !data) return false;
  const secret = jobToken(keys, data);
  if (!secret) return false;
  const supplied = new TextEncoder().encode(token);
  const expected = new TextEncoder().encode(secret);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
