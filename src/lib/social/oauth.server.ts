// Vuelta de OAuth de Instagram y TikTok: valida el estado de un solo uso,
// cambia el código por tokens y guarda la cuenta. Nunca muestra tokens.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { safeError, type Platform } from "./core";
import { saveAccount } from "./accounts.server";
import { igExchangeCode } from "./instagram-api.server";
import { tiktokExchangeCode, tiktokUser } from "./tiktok-api.server";

const db = supabaseAdmin as any;

function back(request: Request, platform: Platform, result: "ok" | "error", message?: string) {
  const url = new URL("/admin/redes", request.url);
  url.searchParams.set("conexion", platform);
  url.searchParams.set("resultado", result);
  if (message) url.searchParams.set("mensaje", message.slice(0, 200));
  return new Response(null, {
    status: 302,
    headers: { Location: url.toString(), "Cache-Control": "no-store" },
  });
}

export async function handleCallback(request: Request, platform: Platform) {
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code");
  if (!/^[0-9a-f]{48}$/.test(state))
    return back(request, platform, "error", "Estado de conexión inválido");

  // Un solo uso: se borra al leerlo.
  const { data: saved } = await db
    .from("social_oauth_states")
    .delete()
    .eq("state", state)
    .eq("platform", platform)
    .select("user_id,redirect_uri,created_at")
    .maybeSingle();
  if (!saved || Date.now() - Date.parse(saved.created_at) > 600_000)
    return back(request, platform, "error", "La conexión caducó. Vuelve a intentarlo.");
  if (!code) {
    const reason =
      url.searchParams.get("error_description") ||
      url.searchParams.get("error") ||
      "Permiso denegado";
    return back(request, platform, "error", safeError(reason));
  }

  try {
    const now = Date.now();
    if (platform === "instagram") {
      const r = await igExchangeCode(code, saved.redirect_uri);
      if (r.profile.accountType && !/BUSINESS|MEDIA_CREATOR|CREATOR/i.test(r.profile.accountType))
        return back(
          request,
          platform,
          "error",
          "La cuenta de Instagram debe ser profesional (Empresa o Creador)",
        );
      await saveAccount(
        {
          platform,
          account_id: r.profile.id,
          username: r.profile.username,
          display_name: r.profile.name,
          avatar_url: r.profile.avatar,
          access_token: r.token,
          refresh_token: null,
          expires_at: new Date(now + r.expiresIn * 1000).toISOString(),
          refresh_expires_at: null,
          scopes: r.scopes,
        },
        saved.user_id,
      );
    } else {
      const t = await tiktokExchangeCode(code, saved.redirect_uri);
      const user = await tiktokUser(t.token).catch(() => null);
      await saveAccount(
        {
          platform,
          account_id: t.openId || user?.id || "",
          username: user?.username ?? null,
          display_name: user?.name ?? null,
          avatar_url: user?.avatar ?? null,
          access_token: t.token,
          refresh_token: t.refresh,
          expires_at: new Date(now + t.expiresIn * 1000).toISOString(),
          refresh_expires_at: new Date(now + t.refreshExpiresIn * 1000).toISOString(),
          scopes: t.scopes,
        },
        saved.user_id,
      );
    }
    return back(request, platform, "ok");
  } catch (e) {
    console.error(`[social] ${platform} connect failed`);
    return back(request, platform, "error", safeError(e));
  }
}
