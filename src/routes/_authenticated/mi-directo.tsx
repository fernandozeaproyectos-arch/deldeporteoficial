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

  type Conn = {
    bureau: string;
    slot: number;
    label: string | null;
    username: string | null;
    checked_at: string | null;
  };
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

  const studioReady = !!(data.studio as Record<string, boolean>)[bureau];
  const chats = (data.chats as Record<string, { label: string; url: string }[]>)[bureau] ?? [];
  const connect = (slot: number) =>
    run(async () => {
      const r = await connectFn({ data: { bureau, slot } });
      window.location.href = r.url;
    });

  const liveLink = live ? (
    <a
      className="inline-flex items-center gap-2 text-sm font-semibold text-red-600 underline"
      href={`/directo/${bureau}`}
      target="_blank"
      rel="noreferrer"
    >
      <Radio className="h-4 w-4 animate-pulse" /> Ya sales en deldeporte.com · ver
    </a>
  ) : null;

  return (
    <main className="mx-auto max-w-7xl space-y-5 p-4 md:p-6">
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

      {/* Lo único que necesita el corresponsal: su botón, la pantalla y el chat al lado. */}
      {studioReady ? (
        <section className="grid items-start gap-4 md:grid-cols-[360px_minmax(0,1fr)]">
          <WebStudio
            key={bureau}
            getUrl={async () => (await studioFn({ data: { bureau } })).url}
            onLive={() =>
              actionFn({ data: { bureau, action: "check" } })
                .then(() => refetch())
                .catch(() => null)
            }
          />
          <div className="space-y-2">
            <LiveChatTray chats={chats} youtubeId={null} height={640} />
            {liveLink}
          </div>
        </section>
      ) : (
        <section className="grid items-start gap-4 md:grid-cols-[360px_minmax(0,1fr)]">
          <AppCard live={!!live} />
          <div className="space-y-2">
            <LiveChatTray chats={chats} youtubeId={null} height={640} />
            {liveLink}
          </div>
        </section>
      )}

      <details className="rounded-xl border p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Configuración</summary>
        <div className="mt-4 space-y-4">
          {data.admin && (
            <StudioSettings
              name={name}
              configured={studioReady}
              save={(url) =>
                run(
                  () => saveStudioFn({ data: { bureau, url } }),
                  url ? "Servidor de emisión guardado" : "Servidor de emisión quitado",
                )
              }
            />
          )}
          {data.admin && (
            <AppSettings
              data={data}
              save={(v) => run(() => saveFn({ data: v }), "Datos de Restream guardados")}
            />
          )}
          {data.app.configured ? (
            <section className="space-y-3">
              <h2 className="font-semibold">
                Cuentas de Restream{name ? ` · ${name}` : ""} ({conns.length}/{data.maxSlots})
              </h2>
              <Accounts
                conns={conns}
                max={data.maxSlots}
                busy={busy}
                liveSlots={liveSlots}
                onConnect={connect}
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
              {conn && (
                <div className="flex flex-wrap gap-2">
                  <button
                    disabled={busy}
                    className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 font-semibold disabled:opacity-50"
                    onClick={() =>
                      run(async () => {
                        const r = await actionFn({ data: { bureau, action: "check" } });
                        toast[r.live ? "success" : "info"](
                          r.live
                            ? "Directo detectado: ya está en la web"
                            : "No hay un directo en curso",
                        );
                      })
                    }
                  >
                    <RefreshCw className="h-4 w-4" /> Comprobar directo
                  </button>
                  <a
                    className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 font-semibold"
                    href={STUDIO}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Video className="h-4 w-4" /> Estudio de Restream (alternativa)
                  </a>
                </div>
              )}
            </section>
          ) : (
            <p className="text-muted-foreground">
              Administración todavía no ha guardado los datos de la app de Restream.
            </p>
          )}
        </div>
      </details>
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
  conns: {
    slot: number;
    label: string | null;
    username: string | null;
    checked_at: string | null;
  }[];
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
                  <a
                    className="font-semibold text-red-600 underline"
                    href={STUDIO}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Abrir estudio
                  </a>
                  <button
                    disabled={busy}
                    className="underline disabled:opacity-50"
                    onClick={() => {
                      const v = prompt(
                        "Nombre de esta cuenta (p. ej. «YouTube + Instagram» o «TikTok»)",
                        c.label ?? "",
                      );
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

/**
 * Emitir desde la web con el estudio de Restream dentro de la página (sin servidor propio):
 * un botón, el estudio aquí mismo y el chat al lado. La página detecta sola el directo.
 */

/** Enlace de descarga de la app de Android (rama «apk» del repositorio). */
const APK_URL =
  "https://github.com/fernandozeaproyectos-arch/deldeporteoficial/raw/apk/DelDeporte.apk";
const QR_SIZE = 43;
const QR_PATH =
  "M1 1h1v1h-1zM2 1h1v1h-1zM3 1h1v1h-1zM4 1h1v1h-1zM5 1h1v1h-1zM6 1h1v1h-1zM7 1h1v1h-1zM9 1h1v1h-1zM14 1h1v1h-1zM15 1h1v1h-1zM17 1h1v1h-1zM18 1h1v1h-1zM19 1h1v1h-1zM20 1h1v1h-1zM21 1h1v1h-1zM22 1h1v1h-1zM24 1h1v1h-1zM26 1h1v1h-1zM29 1h1v1h-1zM31 1h1v1h-1zM32 1h1v1h-1zM35 1h1v1h-1zM36 1h1v1h-1zM37 1h1v1h-1zM38 1h1v1h-1zM39 1h1v1h-1zM40 1h1v1h-1zM41 1h1v1h-1zM1 2h1v1h-1zM7 2h1v1h-1zM9 2h1v1h-1zM10 2h1v1h-1zM11 2h1v1h-1zM13 2h1v1h-1zM14 2h1v1h-1zM17 2h1v1h-1zM19 2h1v1h-1zM21 2h1v1h-1zM24 2h1v1h-1zM26 2h1v1h-1zM29 2h1v1h-1zM30 2h1v1h-1zM33 2h1v1h-1zM35 2h1v1h-1zM41 2h1v1h-1zM1 3h1v1h-1zM3 3h1v1h-1zM4 3h1v1h-1zM5 3h1v1h-1zM7 3h1v1h-1zM10 3h1v1h-1zM11 3h1v1h-1zM12 3h1v1h-1zM13 3h1v1h-1zM14 3h1v1h-1zM16 3h1v1h-1zM18 3h1v1h-1zM20 3h1v1h-1zM25 3h1v1h-1zM28 3h1v1h-1zM31 3h1v1h-1zM32 3h1v1h-1zM33 3h1v1h-1zM35 3h1v1h-1zM37 3h1v1h-1zM38 3h1v1h-1zM39 3h1v1h-1zM41 3h1v1h-1zM1 4h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1zM5 4h1v1h-1zM7 4h1v1h-1zM9 4h1v1h-1zM10 4h1v1h-1zM11 4h1v1h-1zM15 4h1v1h-1zM17 4h1v1h-1zM21 4h1v1h-1zM22 4h1v1h-1zM25 4h1v1h-1zM27 4h1v1h-1zM31 4h1v1h-1zM32 4h1v1h-1zM35 4h1v1h-1zM37 4h1v1h-1zM38 4h1v1h-1zM39 4h1v1h-1zM41 4h1v1h-1zM1 5h1v1h-1zM3 5h1v1h-1zM4 5h1v1h-1zM5 5h1v1h-1zM7 5h1v1h-1zM11 5h1v1h-1zM12 5h1v1h-1zM16 5h1v1h-1zM17 5h1v1h-1zM18 5h1v1h-1zM20 5h1v1h-1zM22 5h1v1h-1zM23 5h1v1h-1zM25 5h1v1h-1zM27 5h1v1h-1zM28 5h1v1h-1zM29 5h1v1h-1zM30 5h1v1h-1zM31 5h1v1h-1zM32 5h1v1h-1zM35 5h1v1h-1zM37 5h1v1h-1zM38 5h1v1h-1zM39 5h1v1h-1zM41 5h1v1h-1zM1 6h1v1h-1zM7 6h1v1h-1zM11 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM20 6h1v1h-1zM21 6h1v1h-1zM22 6h1v1h-1zM25 6h1v1h-1zM30 6h1v1h-1zM31 6h1v1h-1zM32 6h1v1h-1zM33 6h1v1h-1zM35 6h1v1h-1zM41 6h1v1h-1zM1 7h1v1h-1zM2 7h1v1h-1zM3 7h1v1h-1zM4 7h1v1h-1zM5 7h1v1h-1zM6 7h1v1h-1zM7 7h1v1h-1zM9 7h1v1h-1zM11 7h1v1h-1zM13 7h1v1h-1zM15 7h1v1h-1zM17 7h1v1h-1zM19 7h1v1h-1zM21 7h1v1h-1zM23 7h1v1h-1zM25 7h1v1h-1zM27 7h1v1h-1zM29 7h1v1h-1zM31 7h1v1h-1zM33 7h1v1h-1zM35 7h1v1h-1zM36 7h1v1h-1zM37 7h1v1h-1zM38 7h1v1h-1zM39 7h1v1h-1zM40 7h1v1h-1zM41 7h1v1h-1zM9 8h1v1h-1zM11 8h1v1h-1zM13 8h1v1h-1zM16 8h1v1h-1zM17 8h1v1h-1zM18 8h1v1h-1zM19 8h1v1h-1zM23 8h1v1h-1zM25 8h1v1h-1zM27 8h1v1h-1zM29 8h1v1h-1zM30 8h1v1h-1zM31 8h1v1h-1zM1 9h1v1h-1zM3 9h1v1h-1zM4 9h1v1h-1zM6 9h1v1h-1zM7 9h1v1h-1zM8 9h1v1h-1zM11 9h1v1h-1zM12 9h1v1h-1zM13 9h1v1h-1zM14 9h1v1h-1zM17 9h1v1h-1zM18 9h1v1h-1zM19 9h1v1h-1zM20 9h1v1h-1zM22 9h1v1h-1zM24 9h1v1h-1zM28 9h1v1h-1zM29 9h1v1h-1zM30 9h1v1h-1zM31 9h1v1h-1zM32 9h1v1h-1zM35 9h1v1h-1zM38 9h1v1h-1zM40 9h1v1h-1zM41 9h1v1h-1zM1 10h1v1h-1zM2 10h1v1h-1zM4 10h1v1h-1zM9 10h1v1h-1zM10 10h1v1h-1zM11 10h1v1h-1zM12 10h1v1h-1zM13 10h1v1h-1zM14 10h1v1h-1zM15 10h1v1h-1zM19 10h1v1h-1zM20 10h1v1h-1zM21 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM25 10h1v1h-1zM29 10h1v1h-1zM31 10h1v1h-1zM32 10h1v1h-1zM33 10h1v1h-1zM34 10h1v1h-1zM35 10h1v1h-1zM36 10h1v1h-1zM37 10h1v1h-1zM39 10h1v1h-1zM40 10h1v1h-1zM41 10h1v1h-1zM1 11h1v1h-1zM2 11h1v1h-1zM3 11h1v1h-1zM4 11h1v1h-1zM6 11h1v1h-1zM7 11h1v1h-1zM9 11h1v1h-1zM13 11h1v1h-1zM16 11h1v1h-1zM17 11h1v1h-1zM18 11h1v1h-1zM21 11h1v1h-1zM23 11h1v1h-1zM24 11h1v1h-1zM25 11h1v1h-1zM27 11h1v1h-1zM29 11h1v1h-1zM35 11h1v1h-1zM39 11h1v1h-1zM3 12h1v1h-1zM5 12h1v1h-1zM8 12h1v1h-1zM10 12h1v1h-1zM11 12h1v1h-1zM12 12h1v1h-1zM16 12h1v1h-1zM17 12h1v1h-1zM21 12h1v1h-1zM23 12h1v1h-1zM25 12h1v1h-1zM26 12h1v1h-1zM27 12h1v1h-1zM31 12h1v1h-1zM33 12h1v1h-1zM34 12h1v1h-1zM37 12h1v1h-1zM40 12h1v1h-1zM41 12h1v1h-1zM2 13h1v1h-1zM5 13h1v1h-1zM7 13h1v1h-1zM8 13h1v1h-1zM10 13h1v1h-1zM11 13h1v1h-1zM12 13h1v1h-1zM14 13h1v1h-1zM16 13h1v1h-1zM17 13h1v1h-1zM18 13h1v1h-1zM20 13h1v1h-1zM21 13h1v1h-1zM23 13h1v1h-1zM24 13h1v1h-1zM25 13h1v1h-1zM26 13h1v1h-1zM27 13h1v1h-1zM28 13h1v1h-1zM29 13h1v1h-1zM30 13h1v1h-1zM32 13h1v1h-1zM34 13h1v1h-1zM36 13h1v1h-1zM38 13h1v1h-1zM39 13h1v1h-1zM2 14h1v1h-1zM3 14h1v1h-1zM6 14h1v1h-1zM9 14h1v1h-1zM10 14h1v1h-1zM13 14h1v1h-1zM14 14h1v1h-1zM17 14h1v1h-1zM21 14h1v1h-1zM24 14h1v1h-1zM25 14h1v1h-1zM31 14h1v1h-1zM41 14h1v1h-1zM3 15h1v1h-1zM4 15h1v1h-1zM6 15h1v1h-1zM7 15h1v1h-1zM8 15h1v1h-1zM9 15h1v1h-1zM12 15h1v1h-1zM13 15h1v1h-1zM18 15h1v1h-1zM19 15h1v1h-1zM20 15h1v1h-1zM21 15h1v1h-1zM24 15h1v1h-1zM26 15h1v1h-1zM30 15h1v1h-1zM31 15h1v1h-1zM35 15h1v1h-1zM38 15h1v1h-1zM39 15h1v1h-1zM40 15h1v1h-1zM41 15h1v1h-1zM4 16h1v1h-1zM5 16h1v1h-1zM9 16h1v1h-1zM10 16h1v1h-1zM14 16h1v1h-1zM16 16h1v1h-1zM17 16h1v1h-1zM22 16h1v1h-1zM23 16h1v1h-1zM24 16h1v1h-1zM27 16h1v1h-1zM28 16h1v1h-1zM32 16h1v1h-1zM33 16h1v1h-1zM35 16h1v1h-1zM37 16h1v1h-1zM38 16h1v1h-1zM40 16h1v1h-1zM3 17h1v1h-1zM6 17h1v1h-1zM7 17h1v1h-1zM10 17h1v1h-1zM11 17h1v1h-1zM13 17h1v1h-1zM14 17h1v1h-1zM15 17h1v1h-1zM17 17h1v1h-1zM19 17h1v1h-1zM22 17h1v1h-1zM23 17h1v1h-1zM26 17h1v1h-1zM31 17h1v1h-1zM32 17h1v1h-1zM33 17h1v1h-1zM37 17h1v1h-1zM40 17h1v1h-1zM4 18h1v1h-1zM6 18h1v1h-1zM10 18h1v1h-1zM16 18h1v1h-1zM17 18h1v1h-1zM19 18h1v1h-1zM21 18h1v1h-1zM22 18h1v1h-1zM23 18h1v1h-1zM25 18h1v1h-1zM26 18h1v1h-1zM27 18h1v1h-1zM28 18h1v1h-1zM29 18h1v1h-1zM30 18h1v1h-1zM31 18h1v1h-1zM33 18h1v1h-1zM34 18h1v1h-1zM36 18h1v1h-1zM40 18h1v1h-1zM1 19h1v1h-1zM2 19h1v1h-1zM4 19h1v1h-1zM5 19h1v1h-1zM6 19h1v1h-1zM7 19h1v1h-1zM9 19h1v1h-1zM12 19h1v1h-1zM13 19h1v1h-1zM15 19h1v1h-1zM16 19h1v1h-1zM17 19h1v1h-1zM19 19h1v1h-1zM21 19h1v1h-1zM23 19h1v1h-1zM28 19h1v1h-1zM29 19h1v1h-1zM30 19h1v1h-1zM33 19h1v1h-1zM34 19h1v1h-1zM37 19h1v1h-1zM38 19h1v1h-1zM1 20h1v1h-1zM2 20h1v1h-1zM3 20h1v1h-1zM4 20h1v1h-1zM9 20h1v1h-1zM11 20h1v1h-1zM12 20h1v1h-1zM13 20h1v1h-1zM16 20h1v1h-1zM18 20h1v1h-1zM19 20h1v1h-1zM22 20h1v1h-1zM25 20h1v1h-1zM28 20h1v1h-1zM29 20h1v1h-1zM33 20h1v1h-1zM35 20h1v1h-1zM36 20h1v1h-1zM38 20h1v1h-1zM39 20h1v1h-1zM40 20h1v1h-1zM41 20h1v1h-1zM1 21h1v1h-1zM4 21h1v1h-1zM5 21h1v1h-1zM6 21h1v1h-1zM7 21h1v1h-1zM8 21h1v1h-1zM9 21h1v1h-1zM10 21h1v1h-1zM14 21h1v1h-1zM16 21h1v1h-1zM17 21h1v1h-1zM20 21h1v1h-1zM24 21h1v1h-1zM26 21h1v1h-1zM29 21h1v1h-1zM31 21h1v1h-1zM32 21h1v1h-1zM34 21h1v1h-1zM35 21h1v1h-1zM37 21h1v1h-1zM38 21h1v1h-1zM39 21h1v1h-1zM40 21h1v1h-1zM2 22h1v1h-1zM4 22h1v1h-1zM5 22h1v1h-1zM6 22h1v1h-1zM10 22h1v1h-1zM11 22h1v1h-1zM13 22h1v1h-1zM14 22h1v1h-1zM15 22h1v1h-1zM16 22h1v1h-1zM18 22h1v1h-1zM20 22h1v1h-1zM21 22h1v1h-1zM22 22h1v1h-1zM24 22h1v1h-1zM25 22h1v1h-1zM26 22h1v1h-1zM27 22h1v1h-1zM30 22h1v1h-1zM31 22h1v1h-1zM32 22h1v1h-1zM33 22h1v1h-1zM34 22h1v1h-1zM35 22h1v1h-1zM36 22h1v1h-1zM37 22h1v1h-1zM38 22h1v1h-1zM39 22h1v1h-1zM40 22h1v1h-1zM41 22h1v1h-1zM1 23h1v1h-1zM2 23h1v1h-1zM3 23h1v1h-1zM7 23h1v1h-1zM9 23h1v1h-1zM10 23h1v1h-1zM12 23h1v1h-1zM15 23h1v1h-1zM16 23h1v1h-1zM19 23h1v1h-1zM21 23h1v1h-1zM22 23h1v1h-1zM23 23h1v1h-1zM24 23h1v1h-1zM26 23h1v1h-1zM29 23h1v1h-1zM30 23h1v1h-1zM36 23h1v1h-1zM40 23h1v1h-1zM1 24h1v1h-1zM6 24h1v1h-1zM8 24h1v1h-1zM10 24h1v1h-1zM11 24h1v1h-1zM12 24h1v1h-1zM14 24h1v1h-1zM15 24h1v1h-1zM16 24h1v1h-1zM20 24h1v1h-1zM21 24h1v1h-1zM23 24h1v1h-1zM26 24h1v1h-1zM28 24h1v1h-1zM29 24h1v1h-1zM31 24h1v1h-1zM32 24h1v1h-1zM34 24h1v1h-1zM40 24h1v1h-1zM41 24h1v1h-1zM3 25h1v1h-1zM4 25h1v1h-1zM7 25h1v1h-1zM8 25h1v1h-1zM11 25h1v1h-1zM12 25h1v1h-1zM13 25h1v1h-1zM14 25h1v1h-1zM16 25h1v1h-1zM18 25h1v1h-1zM23 25h1v1h-1zM24 25h1v1h-1zM25 25h1v1h-1zM26 25h1v1h-1zM27 25h1v1h-1zM28 25h1v1h-1zM29 25h1v1h-1zM30 25h1v1h-1zM32 25h1v1h-1zM39 25h1v1h-1zM2 26h1v1h-1zM3 26h1v1h-1zM9 26h1v1h-1zM16 26h1v1h-1zM17 26h1v1h-1zM20 26h1v1h-1zM25 26h1v1h-1zM27 26h1v1h-1zM28 26h1v1h-1zM29 26h1v1h-1zM30 26h1v1h-1zM31 26h1v1h-1zM32 26h1v1h-1zM33 26h1v1h-1zM35 26h1v1h-1zM38 26h1v1h-1zM39 26h1v1h-1zM41 26h1v1h-1zM1 27h1v1h-1zM3 27h1v1h-1zM5 27h1v1h-1zM6 27h1v1h-1zM7 27h1v1h-1zM10 27h1v1h-1zM16 27h1v1h-1zM17 27h1v1h-1zM18 27h1v1h-1zM19 27h1v1h-1zM20 27h1v1h-1zM25 27h1v1h-1zM29 27h1v1h-1zM31 27h1v1h-1zM32 27h1v1h-1zM33 27h1v1h-1zM34 27h1v1h-1zM37 27h1v1h-1zM38 27h1v1h-1zM40 27h1v1h-1zM41 27h1v1h-1zM3 28h1v1h-1zM5 28h1v1h-1zM6 28h1v1h-1zM8 28h1v1h-1zM11 28h1v1h-1zM14 28h1v1h-1zM15 28h1v1h-1zM17 28h1v1h-1zM20 28h1v1h-1zM22 28h1v1h-1zM23 28h1v1h-1zM24 28h1v1h-1zM28 28h1v1h-1zM31 28h1v1h-1zM32 28h1v1h-1zM33 28h1v1h-1zM34 28h1v1h-1zM35 28h1v1h-1zM36 28h1v1h-1zM37 28h1v1h-1zM38 28h1v1h-1zM40 28h1v1h-1zM2 29h1v1h-1zM3 29h1v1h-1zM5 29h1v1h-1zM7 29h1v1h-1zM8 29h1v1h-1zM9 29h1v1h-1zM13 29h1v1h-1zM14 29h1v1h-1zM16 29h1v1h-1zM17 29h1v1h-1zM19 29h1v1h-1zM21 29h1v1h-1zM22 29h1v1h-1zM23 29h1v1h-1zM25 29h1v1h-1zM26 29h1v1h-1zM28 29h1v1h-1zM31 29h1v1h-1zM32 29h1v1h-1zM34 29h1v1h-1zM35 29h1v1h-1zM37 29h1v1h-1zM38 29h1v1h-1zM40 29h1v1h-1zM3 30h1v1h-1zM4 30h1v1h-1zM5 30h1v1h-1zM9 30h1v1h-1zM10 30h1v1h-1zM11 30h1v1h-1zM12 30h1v1h-1zM17 30h1v1h-1zM19 30h1v1h-1zM20 30h1v1h-1zM21 30h1v1h-1zM22 30h1v1h-1zM23 30h1v1h-1zM26 30h1v1h-1zM32 30h1v1h-1zM35 30h1v1h-1zM36 30h1v1h-1zM40 30h1v1h-1zM1 31h1v1h-1zM4 31h1v1h-1zM6 31h1v1h-1zM7 31h1v1h-1zM8 31h1v1h-1zM10 31h1v1h-1zM12 31h1v1h-1zM14 31h1v1h-1zM15 31h1v1h-1zM16 31h1v1h-1zM18 31h1v1h-1zM19 31h1v1h-1zM20 31h1v1h-1zM22 31h1v1h-1zM23 31h1v1h-1zM30 31h1v1h-1zM31 31h1v1h-1zM33 31h1v1h-1zM34 31h1v1h-1zM35 31h1v1h-1zM36 31h1v1h-1zM37 31h1v1h-1zM38 31h1v1h-1zM4 32h1v1h-1zM6 32h1v1h-1zM8 32h1v1h-1zM10 32h1v1h-1zM13 32h1v1h-1zM14 32h1v1h-1zM17 32h1v1h-1zM18 32h1v1h-1zM20 32h1v1h-1zM24 32h1v1h-1zM27 32h1v1h-1zM28 32h1v1h-1zM29 32h1v1h-1zM30 32h1v1h-1zM33 32h1v1h-1zM35 32h1v1h-1zM36 32h1v1h-1zM38 32h1v1h-1zM39 32h1v1h-1zM41 32h1v1h-1zM2 33h1v1h-1zM3 33h1v1h-1zM4 33h1v1h-1zM5 33h1v1h-1zM7 33h1v1h-1zM8 33h1v1h-1zM9 33h1v1h-1zM10 33h1v1h-1zM11 33h1v1h-1zM13 33h1v1h-1zM15 33h1v1h-1zM18 33h1v1h-1zM19 33h1v1h-1zM27 33h1v1h-1zM28 33h1v1h-1zM30 33h1v1h-1zM31 33h1v1h-1zM32 33h1v1h-1zM33 33h1v1h-1zM34 33h1v1h-1zM35 33h1v1h-1zM36 33h1v1h-1zM37 33h1v1h-1zM38 33h1v1h-1zM39 33h1v1h-1zM41 33h1v1h-1zM9 34h1v1h-1zM12 34h1v1h-1zM14 34h1v1h-1zM18 34h1v1h-1zM20 34h1v1h-1zM21 34h1v1h-1zM22 34h1v1h-1zM24 34h1v1h-1zM25 34h1v1h-1zM26 34h1v1h-1zM29 34h1v1h-1zM31 34h1v1h-1zM33 34h1v1h-1zM37 34h1v1h-1zM38 34h1v1h-1zM39 34h1v1h-1zM40 34h1v1h-1zM41 34h1v1h-1zM1 35h1v1h-1zM2 35h1v1h-1zM3 35h1v1h-1zM4 35h1v1h-1zM5 35h1v1h-1zM6 35h1v1h-1zM7 35h1v1h-1zM9 35h1v1h-1zM10 35h1v1h-1zM12 35h1v1h-1zM15 35h1v1h-1zM16 35h1v1h-1zM17 35h1v1h-1zM19 35h1v1h-1zM21 35h1v1h-1zM24 35h1v1h-1zM25 35h1v1h-1zM26 35h1v1h-1zM29 35h1v1h-1zM30 35h1v1h-1zM32 35h1v1h-1zM33 35h1v1h-1zM35 35h1v1h-1zM37 35h1v1h-1zM38 35h1v1h-1zM40 35h1v1h-1zM1 36h1v1h-1zM7 36h1v1h-1zM9 36h1v1h-1zM10 36h1v1h-1zM11 36h1v1h-1zM16 36h1v1h-1zM18 36h1v1h-1zM20 36h1v1h-1zM21 36h1v1h-1zM24 36h1v1h-1zM29 36h1v1h-1zM31 36h1v1h-1zM33 36h1v1h-1zM37 36h1v1h-1zM41 36h1v1h-1zM1 37h1v1h-1zM3 37h1v1h-1zM4 37h1v1h-1zM5 37h1v1h-1zM7 37h1v1h-1zM10 37h1v1h-1zM14 37h1v1h-1zM15 37h1v1h-1zM16 37h1v1h-1zM22 37h1v1h-1zM24 37h1v1h-1zM25 37h1v1h-1zM27 37h1v1h-1zM28 37h1v1h-1zM29 37h1v1h-1zM31 37h1v1h-1zM33 37h1v1h-1zM34 37h1v1h-1zM35 37h1v1h-1zM36 37h1v1h-1zM37 37h1v1h-1zM39 37h1v1h-1zM1 38h1v1h-1zM3 38h1v1h-1zM4 38h1v1h-1zM5 38h1v1h-1zM7 38h1v1h-1zM9 38h1v1h-1zM10 38h1v1h-1zM11 38h1v1h-1zM13 38h1v1h-1zM15 38h1v1h-1zM17 38h1v1h-1zM20 38h1v1h-1zM23 38h1v1h-1zM25 38h1v1h-1zM27 38h1v1h-1zM28 38h1v1h-1zM29 38h1v1h-1zM30 38h1v1h-1zM31 38h1v1h-1zM32 38h1v1h-1zM33 38h1v1h-1zM37 38h1v1h-1zM39 38h1v1h-1zM40 38h1v1h-1zM1 39h1v1h-1zM3 39h1v1h-1zM4 39h1v1h-1zM5 39h1v1h-1zM7 39h1v1h-1zM9 39h1v1h-1zM10 39h1v1h-1zM12 39h1v1h-1zM14 39h1v1h-1zM15 39h1v1h-1zM16 39h1v1h-1zM19 39h1v1h-1zM20 39h1v1h-1zM25 39h1v1h-1zM31 39h1v1h-1zM32 39h1v1h-1zM33 39h1v1h-1zM36 39h1v1h-1zM40 39h1v1h-1zM41 39h1v1h-1zM1 40h1v1h-1zM7 40h1v1h-1zM10 40h1v1h-1zM11 40h1v1h-1zM12 40h1v1h-1zM15 40h1v1h-1zM21 40h1v1h-1zM22 40h1v1h-1zM23 40h1v1h-1zM24 40h1v1h-1zM25 40h1v1h-1zM27 40h1v1h-1zM29 40h1v1h-1zM31 40h1v1h-1zM32 40h1v1h-1zM33 40h1v1h-1zM35 40h1v1h-1zM37 40h1v1h-1zM38 40h1v1h-1zM40 40h1v1h-1zM1 41h1v1h-1zM2 41h1v1h-1zM3 41h1v1h-1zM4 41h1v1h-1zM5 41h1v1h-1zM6 41h1v1h-1zM7 41h1v1h-1zM9 41h1v1h-1zM11 41h1v1h-1zM14 41h1v1h-1zM18 41h1v1h-1zM19 41h1v1h-1zM20 41h1v1h-1zM22 41h1v1h-1zM23 41h1v1h-1zM24 41h1v1h-1zM26 41h1v1h-1zM28 41h1v1h-1zM31 41h1v1h-1zM32 41h1v1h-1zM33 41h1v1h-1zM34 41h1v1h-1zM35 41h1v1h-1zM38 41h1v1h-1zM40 41h1v1h-1z";

/** Se emite desde la app; aquí, el estado y el chat en grande. */
function AppCard({ live }: { live: boolean }) {
  return (
    <div className="space-y-4 rounded-xl border bg-card p-5">
      {live ? (
        <p className="inline-flex items-center gap-2 rounded-full bg-red-600 px-3 py-1 text-sm font-black tracking-widest text-white">
          <Radio className="h-4 w-4 animate-pulse" /> ESTÁS EN VIVO
        </p>
      ) : (
        <p className="text-sm font-semibold text-muted-foreground">Ahora no estás en directo</p>
      )}
      <div>
        <h2 className="font-display text-2xl">Para emitir, abre la app de DelDeporte</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          En la app pulsa «Iniciar directo» y listo: sales en tus redes y en deldeporte.com. Aquí
          verás el chat en grande mientras emites.
        </p>
      </div>
      <div className="flex items-center gap-4">
        <svg
          viewBox={`0 0 ${QR_SIZE} ${QR_SIZE}`}
          className="h-36 w-36 shrink-0 rounded-lg bg-white p-1"
          shapeRendering="crispEdges"
          role="img"
          aria-label="Código QR para descargar la app"
        >
          <path d={QR_PATH} fill="#000" />
        </svg>
        <div className="space-y-2 text-sm">
          <p>Escanéalo con tu Android para descargar la app.</p>
          <a
            href={APK_URL}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 font-bold text-primary-foreground"
          >
            Descargar app (Android)
          </a>
          <p className="text-xs text-muted-foreground">
            Al instalarla, Android puede pedir permitir «orígenes desconocidos». Entra con tu
            usuario de DelDeporte en Perfil → Corresponsales.
          </p>
        </div>
      </div>
    </div>
  );
}
