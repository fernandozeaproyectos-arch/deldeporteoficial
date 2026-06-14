import { supabaseAdmin } from "@/integrations/supabase/client.server";

const KEY = "ig_access_token";

/**
 * Returns the active Instagram long-lived token.
 * Prefers the value stored in `app_secrets` (rotated automatically) and
 * falls back to the IG_ACCESS_TOKEN env secret when the DB row is missing
 * (first run / bootstrap).
 */
export async function getIgAccessToken(): Promise<string | null> {
  try {
    const { data } = await supabaseAdmin
      .from("app_secrets" as never)
      .select("value")
      .eq("key", KEY)
      .maybeSingle();
    const stored = (data as { value?: string } | null)?.value;
    if (stored && stored.length > 20) return stored;
  } catch (e) {
    console.error("[ig-token] read failed", e);
  }
  return process.env.IG_ACCESS_TOKEN ?? null;
}

export async function saveIgAccessToken(token: string, expiresInSec?: number) {
  const expires_at = expiresInSec
    ? new Date(Date.now() + expiresInSec * 1000).toISOString()
    : null;
  const { error } = await supabaseAdmin
    .from("app_secrets" as never)
    .upsert({ key: KEY, value: token, expires_at, updated_at: new Date().toISOString() } as never);
  if (error) throw new Error(`save token: ${error.message}`);
}

/**
 * Refresh an Instagram long-lived token using the ig_refresh_token grant
 * (works for tokens issued via Instagram Login — no app secret required).
 * Returns the new token + expires_in seconds.
 */
export async function refreshIgToken(currentToken: string): Promise<{ token: string; expiresIn: number }> {
  const url = `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(currentToken)}`;
  const res = await fetch(url);
  const body = await res.text();
  if (!res.ok) throw new Error(`IG refresh ${res.status}: ${body.slice(0, 400)}`);
  const json = JSON.parse(body) as { access_token: string; expires_in: number };
  if (!json.access_token) throw new Error(`IG refresh: missing access_token in ${body.slice(0, 200)}`);
  return { token: json.access_token, expiresIn: json.expires_in };
}