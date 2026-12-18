// Cuentas de DelDeporte conectadas por OAuth y renovación de sus tokens.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getIgAccessToken, saveIgAccessToken } from "@/lib/ig-token.server";
import { needsRefresh, safeError, type Platform } from "./core";
// Nota: el cron antiguo /api/public/hooks/refresh-ig-token renueva app_secrets;
// si la cuenta está conectada aquí, esta renovación mantiene ambos en sincronía.
import { igProfile, igRefreshToken } from "./instagram-api.server";
import { tiktokRefresh } from "./tiktok-api.server";

const db = supabaseAdmin as any;

export type AccountRow = {
  platform: Platform;
  account_id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  access_token: string;
  refresh_token: string | null;
  expires_at: string | null;
  refresh_expires_at: string | null;
  scopes: string[];
  connected_at: string;
  updated_at: string;
};

export async function readAccount(platform: Platform): Promise<AccountRow | null> {
  const { data, error } = await db
    .from("social_accounts")
    .select("*")
    .eq("platform", platform)
    .maybeSingle();
  if (error) throw Error("No se pudo leer la cuenta conectada");
  return data ?? null;
}

export async function saveAccount(
  row: Partial<AccountRow> & { platform: Platform; account_id: string; access_token: string },
  userId?: string,
) {
  const now = new Date().toISOString();
  const { error } = await db
    .from("social_accounts")
    .upsert(
      { ...row, connected_by: userId ?? null, connected_at: now, updated_at: now },
      { onConflict: "platform" },
    );
  if (error) throw Error("No se pudo guardar la cuenta conectada");
  // La publicación automática de noticias sigue leyendo app_secrets.
  if (row.platform === "instagram") {
    const seconds = row.expires_at
      ? Math.max(0, Math.round((Date.parse(row.expires_at) - Date.now()) / 1000))
      : undefined;
    await saveIgAccessToken(row.access_token, seconds);
  }
}

export async function removeAccount(platform: Platform) {
  const { error } = await db.from("social_accounts").delete().eq("platform", platform);
  if (error) throw Error("No se pudo desconectar la cuenta");
}

/**
 * Token de Instagram vigente. Si la cuenta no se ha conectado todavía desde el
 * panel, usa el token existente (app_secrets o IG_ACCESS_TOKEN) para no romper
 * lo que ya funciona.
 */
export async function instagramToken() {
  const row = await readAccount("instagram");
  if (row) return { token: row.access_token, accountId: row.account_id, row };
  const token = await getIgAccessToken();
  if (!token) return null;
  const profile = await igProfile(token);
  return { token, accountId: profile.id, row: null };
}

/** Token de TikTok vigente; lo renueva si le quedan menos de 10 minutos. */
export async function tiktokToken() {
  const row = await readAccount("tiktok");
  if (!row) return null;
  if (!needsRefresh("tiktok", row.expires_at))
    return { token: row.access_token, accountId: row.account_id, row };
  if (!row.refresh_token) throw Error("La conexión con TikTok caducó: vuelve a conectarla");
  const fresh = await tiktokRefresh(row.refresh_token);
  const now = Date.now();
  const patch = {
    access_token: fresh.token,
    refresh_token: fresh.refresh || row.refresh_token,
    expires_at: new Date(now + fresh.expiresIn * 1000).toISOString(),
    refresh_expires_at: new Date(now + fresh.refreshExpiresIn * 1000).toISOString(),
    updated_at: new Date(now).toISOString(),
  };
  const { error } = await db.from("social_accounts").update(patch).eq("platform", "tiktok");
  if (error) console.error("[social] tiktok token not saved");
  return { token: fresh.token, accountId: row.account_id, row: { ...row, ...patch } };
}

/** Renueva el token de Instagram (dura 60 días) cuando le quedan menos de 15. */
export async function refreshInstagramIfNeeded(now = Date.now()) {
  const row = await readAccount("instagram");
  if (!row || !needsRefresh("instagram", row.expires_at, now)) return { refreshed: false };
  // Sin fecha de caducidad conocida, se intenta como mucho una vez cada 12 horas.
  if (!row.expires_at && now - Date.parse(row.updated_at) < 12 * 3600_000)
    return { refreshed: false };
  try {
    const fresh = await igRefreshToken(row.access_token);
    const expires_at = new Date(now + fresh.expiresIn * 1000).toISOString();
    const { error } = await db
      .from("social_accounts")
      .update({ access_token: fresh.token, expires_at, updated_at: new Date(now).toISOString() })
      .eq("platform", "instagram");
    if (error) throw Error("No se pudo guardar el token renovado");
    await saveIgAccessToken(fresh.token, fresh.expiresIn);
    return { refreshed: true };
  } catch (e) {
    await db
      .from("social_accounts")
      .update({ updated_at: new Date(now).toISOString() })
      .eq("platform", "instagram");
    return { refreshed: false, error: safeError(e) };
  }
}
