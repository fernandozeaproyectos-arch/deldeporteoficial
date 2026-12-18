// Credenciales de las apps de Meta y TikTok. Se guardan desde /admin/redes en
// app_secrets (tabla solo de servidor); si no hay valor guardado se usan los
// secretos del proyecto. Nunca se devuelven al navegador.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Platform } from "./core";

const db = supabaseAdmin as any;

export const CREDENTIAL_KEYS = {
  instagram: { id: "instagram_app_id", secret: "instagram_app_secret" },
  tiktok: { id: "tiktok_client_key", secret: "tiktok_client_secret" },
} as const;

const ENV = {
  instagram: { id: "INSTAGRAM_APP_ID", secret: "INSTAGRAM_APP_SECRET" },
  tiktok: { id: "TIKTOK_CLIENT_KEY", secret: "TIKTOK_CLIENT_SECRET" },
} as const;

export async function appCredentials(platform: Platform) {
  const keys = CREDENTIAL_KEYS[platform];
  const { data } = await db
    .from("app_secrets")
    .select("key,value")
    .in("key", [keys.id, keys.secret]);
  const stored = new Map<string, string>((data ?? []).map((r: any) => [r.key, r.value]));
  const id = stored.get(keys.id) || process.env[ENV[platform].id] || "";
  const secret = stored.get(keys.secret) || process.env[ENV[platform].secret] || "";
  return {
    id,
    secret,
    source: stored.get(keys.id) ? ("panel" as const) : id ? ("env" as const) : null,
  };
}

export async function requireCredentials(platform: Platform) {
  const c = await appCredentials(platform);
  if (!c.id || !c.secret)
    throw Error(
      `Faltan los datos de la app de ${platform === "instagram" ? "Instagram" : "TikTok"}: complétalos en /admin/redes → Cuentas`,
    );
  return c;
}

/** Guarda solo los campos enviados; un secreto vacío conserva el anterior. */
export async function saveCredentials(platform: Platform, id?: string, secret?: string) {
  const keys = CREDENTIAL_KEYS[platform];
  const now = new Date().toISOString();
  const rows = [
    ...(id ? [{ key: keys.id, value: id, updated_at: now }] : []),
    ...(secret ? [{ key: keys.secret, value: secret, updated_at: now }] : []),
  ];
  if (!rows.length) return;
  const { error } = await db.from("app_secrets").upsert(rows, { onConflict: "key" });
  if (error) throw Error("No se pudieron guardar los datos de la app");
}

export async function clearCredentials(platform: Platform) {
  const keys = CREDENTIAL_KEYS[platform];
  const { error } = await db.from("app_secrets").delete().in("key", [keys.id, keys.secret]);
  if (error) throw Error("No se pudieron borrar los datos de la app");
}

/** Muestra solo el principio del identificador público (nunca el secreto). */
export const maskId = (id: string) =>
  id ? id.slice(0, 4) + "•".repeat(Math.max(0, Math.min(8, id.length - 4))) : "";
