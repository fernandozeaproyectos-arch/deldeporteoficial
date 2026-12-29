import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Radio, Link2, RefreshCw, Unplug, Video, Copy } from "lucide-react";
import { LiveChatTray } from "@/components/LiveChatTray";
import { WebStudio } from "@/components/WebStudio";
import {
  restreamAction,
  restreamConnect,
  restreamPanel,
  restreamSaveApp,
  saveWebStudio,
  webStudioUrl,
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
  const studioFn = useServerFn(webStudioUrl);
  const saveStudioFn = useServerFn(saveWebStudio);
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

  type Conn = { bureau: string; slot: number; label: string | null; username: string | null; checked_at: string | null };
  const conns = (data.connections as Conn[]).filter((c) => c.bureau === bureau);
  const conn = conns[0];
  const live = data.lives.find(
    (l: { bureau: string; ended_at: string | null }) => l.bureau === bureau && !l.ended_at,
  );
  const liveSlots = new Set(
    (data.lives as { bureau: string; slot?: number; ended_at: string | null }[])
      .filter((l) => l.bureau === bureau && !l.ended_at)
      .map((l) => l.slot ?? 1),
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
        <StudioSettings
          name={data.bureaus.find((b) => b.slug === bureau)?.name ?? ""}
          configured={!!(data.studio as Record<string, boolean>)[bureau]}
          save={(url) =>
            run(() => saveStudioFn({ data: { bureau, url } }), url ? "Servidor de emisión guardado" : "Servidor de emisión quitado")
          }
        />
      )}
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
            Antes, en restream.io, conecta tus redes en “Channels”. Puedes enlazar hasta{" "}
            {data.maxSlots} cuentas de Restream (por ejemplo, una para YouTube + Instagram y otra
            para TikTok).
          </p>
          <Accounts
            conns={conns}
            max={data.maxSlots}
            busy={busy}
            liveSlots={liveSlots}
            onConnect={(slot) =>
              run(async () => {
                const r = await connectFn({ data: { bureau, slot } });
                window.location.href = r.url;
              })
            }
            onDisconnect={() => {}}
            onLabel={() => {}}
          />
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
                  {liveSlots.size > 1 ? `${liveSlots.size} cuentas en directo. ` : ""}“{live.title || "Directo"}” se ve ahora en deldeporte.com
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
                {(data.studio as Record<string, boolean>)[bureau] && (
                  <WebStudio
                    getUrl={async () => (await studioFn({ data: { bureau } })).url}
                    onLive={() =>
                      actionFn({ data: { bureau, action: "check" } })
                        .then(() => refetch())
                        .catch(() => null)
                    }
                  />
                )}
                {(data.studio as Record<string, boolean>)[bureau] && (
                  <p className="pt-2 text-sm font-semibold">Otra forma: con el estudio de Restream</p>
                )}
                <ol className="list-decimal space-y-1 pl-5 text-sm">
                  <li>
                    Pulsa <strong>Empezar directo</strong>: se abre tu estudio de Restream con tu
                    cámara.
                  </li>
                  <li>
                    Comprueba que tus redes están activadas y pulsa <strong>Go Live</strong>. Si usas varias cuentas, abre cada estudio desde su tarjeta de abajo.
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
          {live && (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold">Comentarios en vivo de tus redes</h2>
              <LiveChatTray
                chats={(data.chats as Record<string, { label: string; url: string }[]>)[bureau] ?? []}
                youtubeId={null}
                height={480}
              />
            </section>
          )}
          <section className="space-y-3 rounded-xl border p-4 text-sm">
            <h2 className="font-semibold">
              Cuentas de Restream{name ? ` · ${name}` : ""} ({conns.length}/{data.maxSlots})
            </h2>
            <Accounts
              conns={conns}
              max={data.maxSlots}
              busy={busy}
              liveSlots={liveSlots}
              onConnect={(slot) =>
                run(async () => {
                  const r = await connectFn({ data: { bureau, slot } });
                  window.location.href = r.url;
                })
              }
              onDisconnect={(slot) =>
                confirm(`¿Desconectar la cuenta ${slot} de Restream de este perfil?`) &&
                run(
                  () => actionFn({ data: { bureau, slot, action: "disconnect" } }),
                  "Cuenta de Restream desconectada",
                )
              }
              onLabel={(slot, label) =>
                run(
                  () => actionFn({ data: { bureau, slot, action: "label", label } }),
                  "Nombre guardado",
                )
              }
            />
            {conns.length > 1 && (
              <p className="text-xs text-muted-foreground">
                Para emitir con dos cuentas a la vez, abre cada estudio en un navegador distinto
                (o en una ventana de incógnito): Restream solo deja una sesión iniciada por
                navegador. Usar la cámara en dos estudios a la vez funciona mejor en un ordenador
                que en el móvil.
              </p>
            )}
          </section>
        </>
      )}
      <p className="text-xs text-muted-foreground">
        Plan gratis de Restream: cada cuenta emite a 2 plataformas a la vez, con la marca de
        Restream en el vídeo. Para emitir en TikTok, TikTok tiene que dar a tu cuenta su clave de
        emisión. En la web se ve el vídeo de YouTube; las demás redes salen como enlace.
      </p>
    </main>
  );
}

function Accounts({
  conns,
  max,
  busy,
  liveSlots,
  onConnect,
  onDisconnect,
  onLabel,
}: {
  conns: { slot: number; label: string | null; username: string | null; checked_at: string | null }[];
  max: number;
  busy: boolean;
  liveSlots: Set<number>;
  onConnect: (slot: number) => void;
  onDisconnect: (slot: number) => void;
  onLabel: (slot: number, label: string) => void;
}) {
  return (
    <ul className="grid gap-2 sm:grid-cols-3">
      {Array.from({ length: max }, (_, i) => i + 1).map((slot) => {
        const c = conns.find((x) => x.slot === slot);
        return (
          <li
            key={slot}
            className={
              "flex flex-col gap-2 rounded-lg border p-3 " +
              (liveSlots.has(slot) ? "border-red-300 bg-red-50/60" : c ? "" : "border-dashed")
            }
          >
            <div className="flex items-center justify-between gap-2">
              <strong>{c?.label || `Cuenta ${slot}`}</strong>
              {liveSlots.has(slot) && (
                <span className="rounded bg-red-600 px-1.5 text-[10px] font-bold text-white">
                  EN VIVO
                </span>
              )}
            </div>
            {c ? (
              <>
                <span className="text-xs text-muted-foreground">
                  {c.username ? `Restream: ${c.username}` : "Conectada"}
                  {c.checked_at
                    ? ` · ${new Date(c.checked_at).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`
                    : ""}
                </span>
                <div className="mt-auto flex flex-wrap gap-x-3 gap-y-1 text-xs">
                  <a className="font-semibold text-red-600 underline" href={STUDIO} target="_blank" rel="noreferrer">
                    Abrir estudio
                  </a>
                  <button
                    disabled={busy}
                    className="underline disabled:opacity-50"
                    onClick={() => {
                      const v = prompt("Nombre de esta cuenta (p. ej. «YouTube + Instagram» o «TikTok»)", c.label ?? "");
                      if (v !== null) onLabel(slot, v.slice(0, 40));
                    }}
                  >
                    Renombrar
                  </button>
                  <button
                    disabled={busy}
                    className="inline-flex items-center gap-1 text-muted-foreground underline disabled:opacity-50"
                    onClick={() => onDisconnect(slot)}
                  >
                    <Unplug className="h-3 w-3" /> Desconectar
                  </button>
                </div>
              </>
            ) : (
              <button
                disabled={busy}
                className="mt-auto inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                onClick={() => onConnect(slot)}
              >
                <Link2 className="h-4 w-4" /> Conectar cuenta {slot}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function StudioSettings({
  name,
  configured,
  save,
}: {
  name: string;
  configured: boolean;
  save: (url: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  return (
    <section className="space-y-2 rounded-xl border bg-secondary/30 p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <strong>Emitir desde la web{name ? ` · ${name}` : ""} (solo administración)</strong>
        <button className="underline" onClick={() => setOpen(!open)}>
          {open ? "Cerrar" : configured ? "Configurado · Cambiar" : "Configurar"}
        </button>
      </div>
      {open && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            save(url.trim());
            setUrl("");
          }}
        >
          <p>
            Dirección <strong>WHIP</strong> del servidor que recibe la cámara del navegador y la
            reenvía a la cuenta 1 de Restream (Cloudflare Stream o un servidor propio). Déjala vacía
            y guarda para quitarla.
          </p>
          <input
            className="w-full rounded-md border bg-background px-3 py-2"
            placeholder="https://…/whip"
            type="password"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            autoComplete="off"
          />
          <button className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground">
            Guardar
          </button>
          <p className="text-xs text-muted-foreground">
            Es secreta como una clave de emisión: se guarda solo en el servidor.
          </p>
        </form>
      )}
    </section>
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
