import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Radio, Link2, RefreshCw, Unplug, Video, Copy } from "lucide-react";
import {
  restreamAction,
  restreamConnect,
  restreamPanel,
  restreamSaveApp,
} from "@/lib/restream.functions";

// Directos con Restream: Kelbys conecta su cuenta una vez y, en cada directo, pulsa
// "Empezar directo". Restream emite en YouTube y TikTok y la web lo muestra sola.
export const Route = createFileRoute("/_authenticated/mi-directo")({
  head: () => ({
    meta: [{ title: "Mi directo · DelDeporte" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: MiDirecto,
});

const STUDIO = "https://studio.restream.io/";

function MiDirecto() {
  const panelFn = useServerFn(restreamPanel);
  const connectFn = useServerFn(restreamConnect);
  const actionFn = useServerFn(restreamAction);
  const saveFn = useServerFn(restreamSaveApp);
  const { data, error, refetch, isLoading } = useQuery({
    queryKey: ["restream-panel"],
    queryFn: () => panelFn(),
    refetchInterval: 30_000,
  });
  const [bureau, setBureau] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("restream") === "ok") toast.success("Restream conectado");
    if (q.get("restream") === "error")
      toast.error(q.get("mensaje") || "No se pudo conectar Restream");
    if (q.has("restream")) window.history.replaceState(null, "", "/mi-directo");
  }, []);
  useEffect(() => {
    if (data && !bureau)
      setBureau(
        data.bureaus.find((b) => b.slug === "el-kelbys")?.slug ?? data.bureaus[0]?.slug ?? "",
      );
  }, [data, bureau]);

  async function run<T>(fn: () => Promise<T>, ok?: string) {
    setBusy(true);
    try {
      const r = await fn();
      if (ok) toast.success(ok);
      await refetch();
      return r;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Algo falló");
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) return <main className="mx-auto max-w-3xl p-6">Cargando…</main>;
  if (error || !data)
    return (
      <main className="mx-auto max-w-3xl p-6">
        <p className="text-destructive">
          {error instanceof Error && error.message !== "Forbidden"
            ? error.message
            : "Esta página es para corresponsales con perfil y para administración."}
        </p>
      </main>
    );

  const conn = data.connections.find((c: { bureau: string }) => c.bureau === bureau);
  const live = data.lives.find(
    (l: { bureau: string; ended_at: string | null }) => l.bureau === bureau && !l.ended_at,
  );
  const name = data.bureaus.find((b) => b.slug === bureau)?.name ?? "";

  return (
    <main className="mx-auto max-w-3xl space-y-5 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl">Mi directo</h1>
        {data.admin && data.bureaus.length > 1 && (
          <select
            className="rounded-md border bg-background px-3 py-2 text-sm"
            value={bureau}
            onChange={(e) => setBureau(e.target.value)}
          >
            {data.bureaus.map((b) => (
              <option key={b.slug} value={b.slug}>
                {b.name}
              </option>
            ))}
          </select>
        )}
      </header>

      {data.admin && (
        <AppSettings
          data={data}
          save={(v) => run(() => saveFn({ data: v }), "Datos de Restream guardados")}
        />
      )}

      {!data.app.configured ? (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Administración todavía no ha guardado los datos de la app de Restream. Cuando lo haga,
          podrás conectar tu cuenta aquí.
        </p>
      ) : !conn ? (
        <section className="space-y-3 rounded-xl border p-5">
          <h2 className="text-lg font-semibold">1. Conecta tu cuenta de Restream</h2>
          <p className="text-sm text-muted-foreground">
            Solo se hace una vez. Antes, en restream.io, conecta tu canal de YouTube y tu TikTok en
            “Channels”.
          </p>
          <button
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 font-semibold text-primary-foreground disabled:opacity-50"
            onClick={() =>
              run(async () => {
                const r = await connectFn({ data: { bureau } });
                window.location.href = r.url;
              })
            }
          >
            <Link2 className="h-4 w-4" /> Conectar Restream
          </button>
        </section>
      ) : (
        <>
          <section
            className={
              "space-y-4 rounded-xl border p-5 " + (live ? "border-red-300 bg-red-50/60" : "")
            }
          >
            {live ? (
              <>
                <div className="flex items-center gap-2 font-bold text-red-700">
                  <Radio className="h-5 w-5 animate-pulse" /> ESTÁS EN DIRECTO EN LA WEB
                </div>
                <p className="text-sm">
                  “{live.title || "Directo"}” se ve ahora en deldeporte.com
                  {live.youtube_url
                    ? " con el vídeo de YouTube"
                    : " (el vídeo aparecerá cuando YouTube publique la emisión)"}
                  {live.tiktok_url ? " y el enlace a TikTok." : "."}
                </p>
                <div className="flex flex-wrap gap-2 text-sm">
                  <a
                    className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white"
                    href={`/directo/${bureau}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Ver mi directo en la web
                  </a>
                  <a
                    className="rounded-lg border px-4 py-2 font-semibold"
                    href={STUDIO}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Volver al estudio
                  </a>
                </div>
                <p className="text-xs text-muted-foreground">
                  Para terminar, pulsa “End stream” en Restream. La web lo quita sola en menos de un
                  minuto.
                </p>
              </>
            ) : (
              <>
                <h2 className="text-lg font-semibold">Empezar directo</h2>
                <ol className="list-decimal space-y-1 pl-5 text-sm">
                  <li>
                    Pulsa <strong>Empezar directo</strong>: se abre tu estudio de Restream con tu
                    cámara.
                  </li>
                  <li>
                    Comprueba que YouTube y TikTok están activados y pulsa <strong>Go Live</strong>.
                  </li>
                  <li>
                    En menos de un minuto aparece en deldeporte.com con la barra roja EN VIVO.
                    Puedes pulsar “Comprobar ahora” para que salga al instante.
                  </li>
                </ol>
                <div className="flex flex-wrap gap-2">
                  <a
                    className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-3 text-lg font-bold text-white"
                    href={STUDIO}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Video className="h-5 w-5" /> Empezar directo
                  </a>
                  <button
                    disabled={busy}
                    className="inline-flex items-center gap-2 rounded-lg border px-4 py-3 font-semibold disabled:opacity-50"
                    onClick={() =>
                      run(async () => {
                        const r = await actionFn({ data: { bureau, action: "check" } });
                        toast[r.live ? "success" : "info"](
                          r.live
                            ? "Directo detectado: ya está en la web"
                            : "Restream todavía no tiene un directo en curso",
                        );
                      })
                    }
                  >
                    <RefreshCw className="h-4 w-4" /> Comprobar ahora
                  </button>
                </div>
              </>
            )}
          </section>
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm">
            <span>
              Restream conectado{conn.username ? ` como ${conn.username}` : ""}
              {name ? ` · perfil ${name}` : ""}.
              {conn.checked_at
                ? ` Última comprobación: ${new Date(conn.checked_at).toLocaleTimeString("es-ES")}.`
                : ""}
            </span>
            <button
              disabled={busy}
              className="inline-flex items-center gap-1 text-muted-foreground underline disabled:opacity-50"
              onClick={() =>
                confirm("¿Desconectar Restream de este perfil?") &&
                run(
                  () => actionFn({ data: { bureau, action: "disconnect" } }),
                  "Restream desconectado",
                )
              }
            >
              <Unplug className="h-4 w-4" /> Desconectar
            </button>
          </section>
        </>
      )}
      <p className="text-xs text-muted-foreground">
        Plan gratis de Restream: emite a 2 plataformas a la vez (YouTube y TikTok) con la marca de
        Restream en el vídeo. Para emitir en TikTok, TikTok tiene que dar a tu cuenta su clave de
        emisión.
      </p>
    </main>
  );
}

function AppSettings({
  data,
  save,
}: {
  data: {
    app: { configured: boolean; id: string; hasSecret: boolean };
    redirectUri: string;
    scopes: string;
  };
  save: (v: { id?: string; secret?: string }) => void;
}) {
  const [open, setOpen] = useState(!data.app.configured);
  const [id, setId] = useState("");
  const [secret, setSecret] = useState("");
  return (
    <section className="space-y-3 rounded-xl border bg-secondary/30 p-4 text-sm">
      <div className="flex items-center justify-between">
        <strong>App de Restream (solo administración)</strong>
        <button className="underline" onClick={() => setOpen(!open)}>
          {open
            ? "Cerrar"
            : data.app.configured
              ? `Configurada (${data.app.id}) · Cambiar`
              : "Configurar"}
        </button>
      </div>
      {open && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            save({ id: id.trim() || undefined, secret: secret.trim() || undefined });
            setSecret("");
          }}
        >
          <p>
            En developers.restream.io → Applications → Create New, añade esta dirección de retorno y
            marca los permisos <code>{data.scopes}</code>:
          </p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded bg-background px-2 py-1">
              {data.redirectUri}
            </code>
            <button
              type="button"
              className="inline-flex items-center gap-1 underline"
              onClick={() =>
                navigator.clipboard.writeText(data.redirectUri).then(() => toast.success("Copiada"))
              }
            >
              <Copy className="h-3 w-3" /> Copiar
            </button>
          </div>
          <input
            className="w-full rounded-md border bg-background px-3 py-2"
            placeholder="Client ID"
            value={id}
            onChange={(e) => setId(e.target.value)}
            autoComplete="off"
          />
          <input
            className="w-full rounded-md border bg-background px-3 py-2"
            placeholder={
              data.app.hasSecret ? "Client Secret (vacío = conservar el actual)" : "Client Secret"
            }
            type="password"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            autoComplete="new-password"
          />
          <button className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground">
            Guardar
          </button>
          <p className="text-xs text-muted-foreground">
            El secreto se guarda solo en el servidor y no vuelve a mostrarse.
          </p>
        </form>
      )}
    </section>
  );
}
