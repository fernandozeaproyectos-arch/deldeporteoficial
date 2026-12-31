import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { requireAction } from "@/lib/editorial-access";

export const Route = createFileRoute("/.lovable/oauth/consent")({
  ssr: false,
  head: () => ({ meta: [{ name: "robots", content: "noindex,nofollow" }, { name: "referrer", content: "no-referrer" }] }),
  validateSearch: (s: Record<string, unknown>) => ({
    authorization_id: typeof s.authorization_id === "string" ? s.authorization_id : "",
  }),
  beforeLoad: async ({ search, location }) => {
    if (!search.authorization_id) throw new Error("Falta authorization_id");
    const { data } = await supabase.auth.getSession();
    const next = location.pathname + location.searchStr;
    if (!data.session) throw redirect({ to: "/auth", search: { redirect: next } });
  },
  loader: async ({ location }) => {
    // Verify the actual user and editorial role before showing or returning consent.
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) throw new Error("La sesión editorial no es válida.");
    await requireAction({ supabase, userId: userData.user.id }, "writeMcp");
    const authorizationId = new URLSearchParams(location.searchStr).get("authorization_id")!;
    const { data, error } = await (supabase.auth as any).oauth.getAuthorizationDetails(authorizationId);
    if (error) throw error;
    const immediate = data?.redirect_url ?? data?.redirect_to;
    if (immediate && !data?.client) throw redirect({ href: immediate });
    return data;
  },
  component: Consent,
  errorComponent: ({ error }) => (
    <main className="mx-auto max-w-md p-8 text-center">
      <h1 className="text-xl font-bold">No se pudo cargar la autorización</h1>
      <p className="mt-2 text-sm text-muted-foreground">{String((error as Error)?.message ?? error)}</p>
    </main>
  ),
});

function Consent() {
  const details = Route.useLoaderData() as any;
  const { authorization_id } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clientName = details?.client?.name ?? "la aplicación";

  async function decide(approve: boolean) {
    setBusy(true);
    if (approve) {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (error || !data.user) throw new Error("La sesión editorial no es válida.");
        await requireAction({ supabase, userId: data.user.id }, "writeMcp");
      } catch {
        setBusy(false);
        setError("Tu cuenta no tiene permisos editoriales vigentes.");
        return;
      }
    }
    const api = (supabase.auth as any).oauth;
    const { data, error } = approve
      ? await api.approveAuthorization(authorization_id)
      : await api.denyAuthorization(authorization_id);
    if (error) {
      setBusy(false);
      setError(error.message);
      return;
    }
    const target = data?.redirect_url ?? data?.redirect_to;
    if (!target) {
      setBusy(false);
      setError("El servidor de autorización no devolvió una URL de retorno.");
      return;
    }
    window.location.href = target;
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-8">
      <div>
        <h1 className="text-2xl font-bold">Conectar {clientName} a DelDeporte.com</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {clientName} podrá usar las herramientas editoriales de DelDeporte.com actuando como tú.
        </p>
        {details?.client?.redirect_uri && (
          <p className="mt-1 text-xs text-muted-foreground break-all">{details.client.redirect_uri}</p>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button
          disabled={busy}
          onClick={() => decide(true)}
          className="flex-1 rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50"
        >
          Aprobar
        </button>
        <button
          disabled={busy}
          onClick={() => decide(false)}
          className="flex-1 rounded-md border px-4 py-2 font-semibold disabled:opacity-50"
        >
          Cancelar
        </button>
      </div>
      <p className="text-xs text-muted-foreground">
        Esto no omite los permisos ni las políticas de acceso de DelDeporte.com.
      </p>
    </main>
  );
}
