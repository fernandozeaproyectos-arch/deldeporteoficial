import { tr } from "@/lib/i18n/core";
import { createFileRoute } from "@tanstack/react-router";
import { safeAuthReturn, isEditorialAuthReturn, editorialEmailReturn } from "@/lib/editorial-auth-return";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { toast } from "sonner";
import logoVertical from "@/assets/deldeporte-logo-vertical.png.asset.json";

function hasTicket() {
  try { return !!sessionStorage.getItem("dispatch-ticket"); } catch { return false; }
}

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => ({
    redirect: safeAuthReturn(s.redirect),
  }),

  head: () => ({
    meta: [
      { title: tr("Inicia sesión — DelDeporte.com") },
      { name: "robots", content: "noindex,follow" },
      { name: "referrer", content: "no-referrer" },
      { name: "description", content: tr("Accede al chat en vivo de DelDeporte.com con tu correo o cuenta de Google.") },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { redirect: requested = "/" } = Route.useSearch();
  const redirect = requested === "/" && typeof window !== "undefined" && hasTicket() ? "/mi-redaccion" : requested;
  const editorial = isEditorialAuthReturn(redirect);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [alias, setAlias] = useState("");
  const [team, setTeam] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [code, setCode] = useState("");

  useEffect(() => {
    let pending: number | undefined;
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        window.clearTimeout(pending);
        pending = undefined;
      } else if (pending === undefined && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
        // Leave the auth callback before the protected route calls getUser().
        pending = window.setTimeout(() => {
          window.location.replace(safeAuthReturn(redirect));
        }, 0);
      }
    });
    return () => {
      window.clearTimeout(pending);
      sub.subscription.unsubscribe();
    };
  }, [redirect]);

  async function handleGoogle() {
    if (editorial) return;
    setOauthLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin + "/auth",
      });
      if (result.error) {
        toast.error(tr("No se pudo iniciar sesión con Google"));
        setOauthLoading(false);
        return;
      }
      // either redirected, or session set; effect above will navigate
    } catch (e: any) {
      toast.error(e?.message ?? tr("Error con Google"));
      setOauthLoading(false);
    }
  }

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "signup" && !editorial) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin + "/auth",
            data: { alias: alias || email.split("@")[0], favorite_team: team || null },
          },
        });
        if (error) throw error;
        toast.success(tr("Revisa tu correo para confirmar la cuenta."));
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err: any) {
      toast.error(err?.message ?? tr("No se pudo continuar"));
    } finally {
      setLoading(false);
    }
  }

  async function sendEditorialEmail() {
    if (!editorial || !email.trim() || loading) return;
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: false,
          emailRedirectTo: editorialEmailReturn(window.location.origin, redirect),
        },
      });
      if (error) throw error;
      setEmailSent(true);
      toast.success("Revisa tu correo para continuar.");
    } catch {
      toast.error("No se pudo enviar el acceso. Verifica tu correo o usa tu contraseña.");
    } finally {
      setLoading(false);
    }
  }

  async function verifyEditorialCode(e: React.FormEvent) {
    e.preventDefault();
    if (!editorial || !emailSent || loading) return;
    setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(), token: code.trim(), type: "email",
      });
      if (error) throw error;
    } catch {
      toast.error("No se pudo verificar el código. Revisa el correo o solicita otro.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto flex max-w-md flex-col px-4 py-10">
        <img src={logoVertical.url} alt="DelDeporte.com" className="mx-auto mb-6 h-36 w-full object-contain sm:h-44" />
        <h1 className="font-display text-3xl uppercase tracking-wide">
          {editorial ? tr("Acceso editorial") : mode === "signin" ? tr("Iniciar sesión") : tr("Únete al chat")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{editorial ? tr("Inicia sesión con tu cuenta editorial existente para acceder a la redacción o autorizar Codex.") : tr("Participa en el chat en vivo, comenta y debate con miles de aficionados.")}</p>

        {!editorial && <><button
          type="button"
          onClick={handleGoogle}
          disabled={oauthLoading}
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-md border border-input bg-background px-4 py-2.5 text-sm font-semibold hover:bg-secondary disabled:opacity-60"
        >
          <GoogleIcon />{tr(" Continuar con Google")}</button>

        <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-widest text-muted-foreground">
          <span className="h-px flex-1 bg-border" />{tr(" o con correo ")}<span className="h-px flex-1 bg-border" />
        </div></>}

        <form onSubmit={handleEmail} className={editorial ? "mt-6 space-y-3" : "space-y-3"}>
          {mode === "signup" && !editorial && (
            <>
              <input
                type="text"
                placeholder={tr("Alias (ej. GolazoMX)")}
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                maxLength={32}
                className="w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
              <input
                type="text"
                placeholder={tr("Equipo favorito (opcional)")}
                value={team}
                onChange={(e) => setTeam(e.target.value)}
                maxLength={32}
                className="w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </>
          )}
          <input
            type="email"
            autoComplete="email"
            required
            placeholder={tr("Correo electrónico")}
            value={email}
            onChange={(e) => { setEmail(e.target.value); setEmailSent(false); setCode(""); }}
            className="w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
          />
          <input
            type="password"
            autoComplete={editorial || mode === "signin" ? "current-password" : "new-password"}
            required
            minLength={6}
            placeholder={tr("Contraseña")}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {loading ? "Procesando…" : editorial || mode === "signin" ? tr("Entrar") : tr("Crear cuenta")}
          </button>
        </form>

        {editorial && <div className="mt-4 space-y-3">
          <button type="button" onClick={sendEditorialEmail} disabled={loading || !email.trim()}
            className="w-full rounded-md border px-4 py-2.5 text-sm font-semibold disabled:opacity-50">
            {emailSent ? "Reenviar acceso por correo" : "Recibir acceso por correo (sin contraseña)"}
          </button>
          {emailSent && <form onSubmit={verifyEditorialCode} className="space-y-3">
            <p className="text-sm text-muted-foreground">Abre el enlace del correo en este navegador o, si recibiste un código, introdúcelo aquí.</p>
            <input type="text" autoComplete="one-time-code" inputMode="numeric" value={code}
              onChange={(e) => setCode(e.target.value)} required placeholder="Código de acceso"
              className="w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm" />
            <button type="submit" disabled={loading || !code.trim()}
              className="w-full rounded-md border px-4 py-2.5 text-sm font-semibold disabled:opacity-50">Verificar código</button>
          </form>}
          <p className="text-xs text-muted-foreground">No se crearán cuentas nuevas ni se modificarán tus permisos.</p>
        </div>}
        {!editorial && <button
          type="button"
          onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
          className="mt-4 text-center text-sm text-muted-foreground hover:text-primary"
        >
          {mode === "signin" ? tr("¿No tienes cuenta? Regístrate") : tr("¿Ya tienes cuenta? Inicia sesión")}
        </button>}
      </main>
      <SiteFooter />
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.6-6 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 16 18.9 13 24 13c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.4 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.8-2 13.3-5.2l-6.1-5c-2 1.4-4.5 2.2-7.2 2.2-5.2 0-9.7-3.4-11.3-8l-6.5 5C9.6 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.5l6.1 5c-.4.3 6.7-4.9 6.7-14.5 0-1.2-.1-2.3-.4-3.5z" />
    </svg>
  );
}
