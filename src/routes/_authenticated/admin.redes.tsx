import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Instagram,
  Link2,
  Loader2,
  Plug,
  RefreshCw,
  Send,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  cancelSocialPost,
  createSocialPosts,
  disconnectSocial,
  instagramInsights,
  listSocialPosts,
  retrySocialPost,
  socialBureaus,
  assignSocialPost,
  runSocialQueue,
  socialLibrary,
  socialPreview,
  socialStatus,
  socialUploadGrant,
  startSocialConnect,
  saveSocialApp,
  saveInstagramToken,
  clearSocialApp,
  tiktokCreator,
  tiktokInsights,
  facebookStatus,
  facebookAction,
  type LibraryItem,
} from "@/lib/social.functions";
import {
  IG_CAPTION_MAX,
  KINDS,
  tiktokCommercialLabel,
  tiktokConsentText,
  validateDraft,
  type Kind,
  type MediaRef,
  type TikTokOptions,
  type TikTokPrivacy,
} from "@/lib/social/core";
import { transfer } from "@/lib/resumable";

export const Route = createFileRoute("/_authenticated/admin/redes")({
  head: () => ({
    meta: [
      { title: "Redes sociales · DelDeporte CMS" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminRedes,
});

const fmt = (n: number | null | undefined) =>
  n == null ? "—" : new Intl.NumberFormat("es-ES").format(n);
const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" }) : "—";

function AdminRedes() {
  const [tab, setTab] = useState("publicar");
  const status = useServerFn(socialStatus);
  const {
    data: state,
    refetch,
    error: statusError,
  } = useQuery({
    queryKey: ["social-status"],
    queryFn: () => status(),
    retry: 1,
  });

  // Resultado de la vuelta de OAuth (?conexion=...&resultado=...).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const platform = q.get("conexion");
    if (!platform) return;
    const name = platform === "tiktok" ? "TikTok" : platform === "facebook" ? "Facebook" : "Instagram";
    if (q.get("resultado") === "ok") toast.success(`${name} conectado`);
    else toast.error(`${name}: ${q.get("mensaje") ?? "no se pudo conectar"}`);
    setTab("cuentas");
    window.history.replaceState(null, "", window.location.pathname);
    refetch();
  }, [refetch]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Share /> Redes sociales
        </h1>
        <p className="text-sm text-muted-foreground">
          Publica reels, historias, fotos, carruseles y vídeos en Instagram y TikTok de DelDeporte,
          y sigue sus estadísticas.
        </p>
      </header>
      {statusError && (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">No se pudo cargar el centro de redes.</p>
            <p>{(statusError as Error).message}</p>
            <button onClick={() => refetch()} className="mt-2 rounded border px-2 py-1 text-xs">
              Reintentar
            </button>
          </div>
        </div>
      )}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="publicar">Publicar</TabsTrigger>
          <TabsTrigger value="cola">
            Cola{" "}
            {state?.queue &&
              (state.queue.scheduled ?? 0) +
                (state.queue.publishing ?? 0) +
                (state.queue.processing ?? 0) >
                0 && (
                <span className="ml-1 rounded bg-primary/10 px-1.5 text-[10px] font-bold text-primary">
                  {(state.queue.scheduled ?? 0) +
                    (state.queue.publishing ?? 0) +
                    (state.queue.processing ?? 0)}
                </span>
              )}
          </TabsTrigger>
          <TabsTrigger value="estadisticas">Estadísticas</TabsTrigger>
          <TabsTrigger value="cuentas">Cuentas</TabsTrigger>
        </TabsList>
        <TabsContent value="publicar">
          <Composer state={state} onDone={() => setTab("cola")} />
        </TabsContent>
        <TabsContent value="cola">
          <Queue active={tab === "cola"} />
        </TabsContent>
        <TabsContent value="estadisticas">
          <Stats state={state} />
        </TabsContent>
        <TabsContent value="cuentas">
          <Accounts state={state} onChange={() => refetch()} />
          <FacebookCard isAdmin={!!state?.isAdmin} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Share() {
  return <Instagram className="h-6 w-6 text-primary" />;
}

type Status = Awaited<ReturnType<typeof socialStatus>> | undefined;

// ── Cuentas ──────────────────────────────────────────────────────────────────

function Accounts({ state, onChange }: { state: Status; onChange: () => void }) {
  const connect = useServerFn(startSocialConnect);
  const disconnect = useServerFn(disconnectSocial);
  const [busy, setBusy] = useState<string | null>(null);
  if (!state) return <Loading />;
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  async function go(platform: "instagram" | "tiktok") {
    setBusy(platform);
    try {
      const { url } = await connect({ data: { platform } });
      window.location.assign(url);
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(null);
    }
  }
  async function drop(platform: "instagram" | "tiktok") {
    if (
      !confirm(
        "¿Desconectar la cuenta? Las publicaciones programadas fallarán hasta que vuelvas a conectarla.",
      )
    )
      return;
    setBusy(platform);
    try {
      await disconnect({ data: { platform } });
      toast.success("Cuenta desconectada");
      onChange();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {(["instagram", "tiktok"] as const).map((p) => {
        const acc = state.accounts.find((a: any) => a.platform === p) as any;
        const name = p === "instagram" ? "Instagram" : "TikTok";
        return (
          <section key={p} className="space-y-3 rounded-lg border bg-background p-5">
            <header className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{name}</h2>
              {acc ? (
                <span className="flex items-center gap-1 text-xs font-semibold text-primary">
                  <CheckCircle2 className="h-4 w-4" /> Conectado
                </span>
              ) : p === "instagram" && state.legacyInstagram ? (
                <span className="text-xs font-semibold text-amber-600">Token antiguo activo</span>
              ) : (
                <span className="text-xs font-semibold text-muted-foreground">Sin conectar</span>
              )}
            </header>
            {acc && (
              <div className="flex items-center gap-3">
                {acc.avatar_url && (
                  <img
                    src={acc.avatar_url}
                    alt=""
                    className="h-12 w-12 rounded-full object-cover"
                  />
                )}
                <div className="text-sm">
                  <div className="font-semibold">@{acc.username ?? acc.account_id}</div>
                  {acc.display_name && (
                    <div className="text-muted-foreground">{acc.display_name}</div>
                  )}
                  <div className="text-xs text-muted-foreground">
                    Conectado el {when(acc.connected_at)}
                    {p === "instagram" && acc.expires_at && (
                      <> · el token se renueva solo (caduca el {when(acc.expires_at)})</>
                    )}
                    {p === "tiktok" && acc.refresh_expires_at && (
                      <> · reconectar antes del {when(acc.refresh_expires_at)}</>
                    )}
                  </div>
                </div>
              </div>
            )}
            {p === "instagram" && !acc && state.legacyInstagram && (
              <p className="text-xs text-muted-foreground">
                La web ya publica con un token guardado. Conecta la cuenta aquí para activar
                estadísticas completas y la renovación automática.
              </p>
            )}
            <AppCredentials platform={p} state={state} onChange={onChange} />
            {p === "instagram" && state.isAdmin && <InstagramTokenForm onChange={onChange} />}
            <div className="rounded bg-secondary/50 p-3 text-xs">
              <div className="font-semibold">
                Dirección de retorno que debes registrar en la app de {name}:
              </div>
              <code className="mt-1 block break-all">
                {origin}/api/social/{p}-callback
              </code>
            </div>
            {state.isAdmin ? (
              <div className="flex gap-2">
                <button
                  disabled={!state.config[p] || busy === p}
                  onClick={() => go(p)}
                  className="flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                >
                  {busy === p ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plug className="h-4 w-4" />
                  )}
                  {acc ? "Reconectar" : "Conectar"} {name}
                </button>
                {acc && (
                  <button
                    disabled={busy === p}
                    onClick={() => drop(p)}
                    className="rounded-md border px-3 py-2 text-sm font-semibold text-destructive"
                  >
                    Desconectar
                  </button>
                )}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Solo administración puede conectar o desconectar cuentas.
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}

// ── Facebook: reels e historias al mismo tiempo que Instagram ────────────────

function FacebookCard({ isAdmin }: { isAdmin: boolean }) {
  const getStatus = useServerFn(facebookStatus);
  const act = useServerFn(facebookAction);
  const { data: fb, refetch } = useQuery({
    queryKey: ["facebook-status"],
    queryFn: () => getStatus(),
    refetchInterval: 60_000,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [id, setId] = useState("");
  const [secret, setSecret] = useState("");
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  async function run(key: string, data: any, ok?: string) {
    setBusy(key);
    try {
      const r: any = await act({ data });
      if (r?.url) return window.location.assign(r.url);
      if (ok) toast.success(ok);
      await refetch();
    } catch (e) {
      const msg = (e as Error).message;
      toast.error(msg.includes("[") ? "Revisa el formato de los datos" : msg);
    } finally {
      setBusy(null);
    }
  }
  if (!fb) return <div className="mt-4"><Loading /></div>;
  const label: Record<string, string> = {
    pending: "En cola",
    publishing: "Publicando",
    published: "Publicado",
    failed: "Falló",
  };

  return (
    <section className="mt-4 space-y-3 rounded-lg border bg-background p-5">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">Facebook</h2>
          <p className="text-xs text-muted-foreground">
            Cada reel o historia en vídeo que salga en Instagram desde el panel se publica también
            en la página de Facebook, de forma automática y en pocos minutos.
          </p>
        </div>
        {fb.page ? (
          <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-primary">
            <CheckCircle2 className="h-4 w-4" /> Conectado
          </span>
        ) : (
          <span className="shrink-0 text-xs font-semibold text-muted-foreground">Sin conectar</span>
        )}
      </header>

      {fb.page && (
        <div className="flex items-center gap-3">
          {fb.page.picture && (
            <img src={fb.page.picture} alt="" className="h-12 w-12 rounded-full object-cover" />
          )}
          <div className="text-sm">
            <div className="font-semibold">{fb.page.name}</div>
            <div className="text-xs text-muted-foreground">Página de Facebook</div>
          </div>
        </div>
      )}

      {fb.pages.length > 1 && isAdmin && (
        <label className="block text-xs">
          <span className="text-muted-foreground">Página donde publicar</span>
          <select
            value={fb.page?.id ?? ""}
            onChange={(e) => e.target.value && run("page", { action: "page", id: e.target.value }, "Página elegida")}
            className="mt-1 w-full rounded border bg-background px-2 py-1.5 text-sm"
          >
            <option value="">Elige una página…</option>
            {fb.pages.map((p: any) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
      )}

      {fb.page && (
        <div className="flex flex-wrap gap-4 text-sm">
          {(["reels", "stories"] as const).map((k) => (
            <label key={k} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={fb.settings[k]}
                disabled={!isAdmin || busy === k}
                onChange={(e) => run(k, { action: "settings", [k]: e.target.checked } as any)}
              />
              {k === "reels" ? "Publicar los reels en Facebook" : "Publicar las historias en Facebook"}
            </label>
          ))}
        </div>
      )}

      <div className={`rounded border p-3 text-xs ${fb.configured ? "" : "border-amber-500/40 bg-amber-500/5"}`}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-semibold">Datos de la app de Meta</p>
            <p className="text-muted-foreground">
              {fb.configured ? `Configurada (${fb.appId}).` : "Falta configurarla para poder conectar la página."}
            </p>
          </div>
          {isAdmin && (
            <button onClick={() => setOpen((o) => !o)} className="shrink-0 rounded border px-2 py-1 font-semibold">
              {open ? "Cerrar" : fb.configured ? "Cambiar" : "Añadir"}
            </button>
          )}
        </div>
        {open && isAdmin && (
          <div className="mt-3 space-y-2">
            <p className="text-muted-foreground">
              Dónde encontrarlos: Meta for Developers → tu app → Configuración de la app → Básica
              («Identificador de la app» y «Clave secreta de la app»). No es el ID de la app de Instagram.
            </p>
            <label className="block">
              <span className="text-muted-foreground">Identificador de la app</span>
              <input value={id} onChange={(e) => setId(e.target.value)} autoComplete="off" inputMode="numeric"
                className="mt-1 w-full rounded border bg-background px-2 py-1.5" />
            </label>
            <label className="block">
              <span className="text-muted-foreground">Clave secreta de la app {fb.hasSecret && "(déjala vacía para conservar la actual)"}</span>
              <input value={secret} onChange={(e) => setSecret(e.target.value)} type="password" autoComplete="new-password"
                className="mt-1 w-full rounded border bg-background px-2 py-1.5" />
            </label>
            <button
              disabled={busy === "app" || (!id.trim() && !secret.trim())}
              onClick={async () => {
                await run("app", { action: "app", ...(id.trim() ? { id: id.trim() } : {}), ...(secret.trim() ? { secret: secret.trim() } : {}) }, "Datos de la app guardados");
                setId(""); setSecret(""); setOpen(false);
              }}
              className="rounded-md bg-primary px-3 py-1.5 font-semibold text-primary-foreground disabled:opacity-50"
            >
              Guardar
            </button>
          </div>
        )}
      </div>

      <div className="rounded bg-secondary/50 p-3 text-xs">
        <div className="font-semibold">Dirección de retorno que debes registrar en la app de Meta:</div>
        <code className="mt-1 block break-all">{origin}/api/social/facebook-callback</code>
      </div>

      {isAdmin ? (
        <div className="flex gap-2">
          <button
            disabled={!fb.configured || busy === "connect"}
            onClick={() => run("connect", { action: "connect" })}
            className="flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {busy === "connect" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plug className="h-4 w-4" />}
            {fb.page ? "Reconectar" : "Conectar"} Facebook
          </button>
          {fb.pages.length > 0 && (
            <button
              disabled={busy === "disconnect"}
              onClick={() => confirm("¿Desconectar Facebook? Los reels dejarán de publicarse allí.") && run("disconnect", { action: "disconnect" }, "Facebook desconectado")}
              className="rounded-md border px-3 py-2 text-sm font-semibold text-destructive"
            >
              Desconectar
            </button>
          )}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Solo administración puede conectar o desconectar cuentas.</p>
      )}

      {fb.recent.length > 0 && (
        <div className="space-y-1 border-t pt-3">
          <p className="text-xs font-semibold">Últimas publicaciones en Facebook</p>
          {fb.recent.map((r: any) => (
            <div key={r.id} className="flex flex-wrap items-center gap-2 text-xs">
              <span className="w-16 font-semibold">{r.kind === "reel" ? "Reel" : "Historia"}</span>
              <span className={r.status === "failed" ? "text-destructive" : r.status === "published" ? "text-primary" : "text-muted-foreground"}>
                {label[r.status] ?? r.status}
              </span>
              <span className="text-muted-foreground">{when(r.published_at ?? r.created_at)}</span>
              {r.permalink && (
                <a href={r.permalink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">
                  Ver <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {r.status === "failed" && (
                <>
                  <span className="min-w-0 flex-1 truncate text-muted-foreground" title={r.error ?? ""}>{r.error}</span>
                  <button onClick={() => run("retry" + r.id, { action: "retry", id: r.id }, "Se reintentará en el próximo minuto")}
                    className="inline-flex items-center gap-1 rounded border px-2 py-0.5 font-semibold">
                    <RefreshCw className="h-3 w-3" /> Reintentar
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

const APP_FIELDS = {
  instagram: {
    id: "ID de la app de Instagram",
    secret: "Clave secreta de la app de Instagram",
    where:
      "Meta for Developers → tu app → Instagram → Configuración de la API con inicio de sesión de Instagram",
  },
  tiktok: {
    id: "Client key",
    secret: "Client secret",
    where: "TikTok for Developers → Manage apps → tu app → Credentials",
  },
} as const;

/** Pegar a mano un token de Instagram generado en Meta (alternativa a "Conectar"). */
function InstagramTokenForm({ onChange }: { onChange: () => void }) {
  const save = useServerFn(saveInstagramToken);
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    try {
      const r = await save({ data: { token: token.trim() } });
      toast.success(`Token guardado para @${r.username}`);
      setToken("");
      setOpen(false);
      onChange();
    } catch (e) {
      const msg = (e as Error).message;
      toast.error(msg.includes("[") ? "El token debe empezar por IG y estar completo" : msg);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="rounded border p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-semibold">Pegar token de acceso</p>
          <p className="text-muted-foreground">
            Si ya generaste un token (IGAA…) en Meta, pégalo aquí en vez de usar «Conectar».
          </p>
        </div>
        <button
          onClick={() => setOpen((o) => !o)}
          className="shrink-0 rounded border px-2 py-1 font-semibold"
        >
          {open ? "Cerrar" : "Pegar"}
        </button>
      </div>
      {open && (
        <div className="mt-3 space-y-2">
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            placeholder="IGAA…"
            className="w-full rounded border bg-background px-2 py-1 font-mono"
          />
          <p className="text-muted-foreground">
            Se comprueba con Instagram, se guarda solo en el servidor y se renueva solo.
          </p>
          <button
            onClick={submit}
            disabled={busy || token.trim().length < 40}
            className="rounded-md bg-primary px-3 py-1.5 font-semibold text-primary-foreground disabled:opacity-50"
          >
            {busy ? "Comprobando…" : "Guardar token"}
          </button>
        </div>
      )}
    </div>
  );
}

/** Formulario para guardar los datos de la app de desarrollador (solo administración). */
function AppCredentials({
  platform,
  state,
  onChange,
}: {
  platform: "instagram" | "tiktok";
  state: NonNullable<Status>;
  onChange: () => void;
}) {
  const save = useServerFn(saveSocialApp);
  const clear = useServerFn(clearSocialApp);
  const app = (state as any).apps?.[platform] as
    | { id: string; hasSecret: boolean; source: "panel" | "env" | null }
    | undefined;
  const configured = state.config[platform];
  const [open, setOpen] = useState(!configured);
  const [id, setId] = useState("");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const f = APP_FIELDS[platform];

  async function submit() {
    setBusy(true);
    try {
      await save({
        data: {
          platform,
          ...(id.trim() ? { id: id.trim() } : {}),
          ...(secret.trim() ? { secret: secret.trim() } : {}),
        },
      });
      toast.success("Datos de la app guardados");
      setId("");
      setSecret("");
      setOpen(false);
      onChange();
    } catch (e) {
      const msg = (e as Error).message;
      toast.error(msg.includes("[") ? "Revisa el formato de los datos" : msg);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!confirm("¿Borrar los datos de la app guardados en el panel?")) return;
    setBusy(true);
    try {
      await clear({ data: { platform } });
      toast.success("Datos borrados");
      onChange();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={`rounded border p-3 text-xs ${configured ? "" : "border-amber-500/40 bg-amber-500/5"}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-semibold">Datos de la app de desarrollador</p>
          <p className="text-muted-foreground">
            {configured
              ? `Configurada${app?.id ? ` (${app.id})` : ""}${app?.source === "env" ? " desde los secretos del proyecto" : ""}.`
              : "Falta configurarla para poder conectar la cuenta."}
          </p>
        </div>
        {state.isAdmin && (
          <button
            onClick={() => setOpen((o) => !o)}
            className="shrink-0 rounded border px-2 py-1 font-semibold"
          >
            {open ? "Cerrar" : configured ? "Cambiar" : "Añadir"}
          </button>
        )}
      </div>
      {open && state.isAdmin && (
        <div className="mt-3 space-y-2">
          <p className="text-muted-foreground">Dónde encontrarlos: {f.where}.</p>
          <label className="block">
            <span className="text-muted-foreground">{f.id}</span>
            <input
              value={id}
              onChange={(e) => setId(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder={app?.id ? `Actual: ${app.id} (déjalo vacío para conservarlo)` : ""}
              className="mt-1 w-full rounded border bg-background px-2 py-1 font-mono"
            />
          </label>
          <label className="block">
            <span className="text-muted-foreground">{f.secret}</span>
            <input
              type="password"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              autoComplete="new-password"
              spellCheck={false}
              placeholder={app?.hasSecret ? "Guardada (déjalo vacío para conservarla)" : ""}
              className="mt-1 w-full rounded border bg-background px-2 py-1 font-mono"
            />
          </label>
          <p className="text-muted-foreground">
            La clave secreta se guarda solo en el servidor y no vuelve a mostrarse.
          </p>
          <div className="flex gap-2">
            <button
              onClick={submit}
              disabled={
                busy ||
                (!id.trim() && !secret.trim()) ||
                (!configured && (!id.trim() || !secret.trim()))
              }
              className="rounded-md bg-primary px-3 py-1.5 font-semibold text-primary-foreground disabled:opacity-50"
            >
              Guardar
            </button>
            {app?.source === "panel" && (
              <button
                onClick={remove}
                disabled={busy}
                className="rounded-md border px-3 py-1.5 font-semibold text-destructive"
              >
                Borrar
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Publicar ─────────────────────────────────────────────────────────────────

type Item = MediaRef & {
  key: string;
  name: string;
  progress?: number;
  preview?: string;
  duration?: number;
  error?: string;
};

const PRIVACY: Record<TikTokPrivacy, string> = {
  PUBLIC_TO_EVERYONE: "Todo el mundo",
  MUTUAL_FOLLOW_FRIENDS: "Amigos",
  FOLLOWER_OF_CREATOR: "Seguidores",
  SELF_ONLY: "Solo yo",
};

function Composer({ state, onDone }: { state: Status; onDone: () => void }) {
  const grantFn = useServerFn(socialUploadGrant);
  const previewFn = useServerFn(socialPreview);
  const libraryFn = useServerFn(socialLibrary);
  const creatorFn = useServerFn(tiktokCreator);
  const createFn = useServerFn(createSocialPosts);
  const runFn = useServerFn(runSocialQueue);
  const qc = useQueryClient();

  const [items, setItems] = useState<Item[]>([]);
  const [caption, setCaption] = useState("");
  const [ig, setIg] = useState(true);
  const [tt, setTt] = useState(false);
  const [igKind, setIgKind] = useState<Kind>("reel");
  const [shareToFeed, setShareToFeed] = useState(true);
  const [thumbSec, setThumbSec] = useState("");
  const [collabs, setCollabs] = useState("");
  const [alt, setAlt] = useState("");
  const [tto, setTto] = useState<TikTokOptions>({
    mode: "direct",
    allowComment: false,
    allowDuet: false,
    allowStitch: false,
  });
  const [commercial, setCommercial] = useState(false);
  const [schedule, setSchedule] = useState("");
  const [bureau, setBureau] = useState("");
  const bureausFn = useServerFn(socialBureaus);
  const bureaus = useQuery({
    queryKey: ["social-bureaus"],
    queryFn: () => bureausFn(),
    staleTime: 300_000,
  });
  const [showLibrary, setShowLibrary] = useState(false);
  const [sending, setSending] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const igConnected =
    !!state &&
    (state.accounts.some((a: any) => a.platform === "instagram") || state.legacyInstagram);
  const ttConnected = !!state && state.accounts.some((a: any) => a.platform === "tiktok");

  const creator = useQuery({
    queryKey: ["tiktok-creator"],
    queryFn: () => creatorFn(),
    enabled: tt && ttConnected,
    staleTime: 60_000,
  });
  const library = useQuery({
    queryKey: ["social-library"],
    queryFn: () => libraryFn(),
    enabled: showLibrary,
  });

  const videos = items.filter((i) => i.type === "video").length;
  const ttKind: Kind = videos ? "tiktok_video" : "tiktok_photo";
  const uploading = items.some((i) => i.progress != null && i.progress < 100);

  // Sugerir el formato de Instagram según los archivos.
  useEffect(() => {
    if (items.length > 1) setIgKind("carousel");
    else if (items.length === 1 && igKind === "carousel")
      setIgKind(items[0].type === "video" ? "reel" : "image");
    else if (items.length === 1 && igKind === "reel" && items[0].type === "image")
      setIgKind("image");
    else if (items.length === 1 && igKind === "image" && items[0].type === "video")
      setIgKind("reel");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length, items[0]?.type]);

  function patch(key: string, p: Partial<Item>) {
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...p } : i)));
  }

  async function addFiles(files: FileList | null) {
    for (const file of Array.from(files ?? [])) {
      const ext = (file.name.split(".").pop() ?? "").toLowerCase();
      if (!["mp4", "mov", "jpg", "jpeg", "webp"].includes(ext)) {
        toast.error(`${file.name}: usa MP4, MOV, JPEG o WEBP`);
        continue;
      }
      const type = ["mp4", "mov"].includes(ext) ? "video" : "image";
      const key = crypto.randomUUID();
      const preview = URL.createObjectURL(file);
      setItems((l) => [
        ...l,
        { key, name: file.name, bucket: "social-media", path: "", type, progress: 0, preview },
      ]);
      if (type === "video") {
        const v = document.createElement("video");
        v.preload = "metadata";
        v.onloadedmetadata = () => patch(key, { duration: v.duration });
        v.src = preview;
      }
      const st: { id: string; url?: string; complete?: boolean } = { id: key };
      let path: string | undefined;
      const contentType =
        ext === "mov"
          ? "video/quicktime"
          : ext === "mp4"
            ? "video/mp4"
            : ext === "webp"
              ? "image/webp"
              : "image/jpeg";
      transfer(
        file,
        st,
        async () => {
          const g = await grantFn({ data: { size: file.size, ext: ext as any, path } });
          path = g.path;
          return g;
        },
        () => {},
        (n) => patch(key, { progress: n }),
        { bucket: "social-media", type: contentType },
      )
        .then(() => patch(key, { progress: 100, path: path! }))
        .catch((e) => patch(key, { error: (e as Error).message, progress: undefined }));
    }
  }

  async function addLibrary(entry: { id: string; media: MediaRef; title: string | null }) {
    const key = entry.id;
    if (items.some((i) => i.key === key)) return;
    const { url } = await previewFn({
      data: { bucket: entry.media.bucket, path: entry.media.path },
    });
    setItems((l) => [
      ...l,
      { ...entry.media, key, name: entry.title ?? "Archivo de corresponsal", preview: url },
    ]);
    if (entry.media.type === "video") {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () => patch(key, { duration: v.duration });
      v.src = url;
    }
    setShowLibrary(false);
  }

  function move(i: number, d: -1 | 1) {
    setItems((l) => {
      const n = [...l];
      const j = i + d;
      if (j < 0 || j >= n.length) return l;
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  }

  const ready = items.filter((i) => i.path && !i.error);
  const media: MediaRef[] = ready.map(({ bucket, path, type }) => ({ bucket, path, type }));
  const igOptions = {
    shareToFeed,
    thumbOffsetMs: thumbSec ? Math.round(Number(thumbSec) * 1000) : undefined,
    collaborators: collabs.split(/[\s,]+/).filter(Boolean),
    altText: alt || undefined,
  };
  const ttOptions: TikTokOptions = {
    ...tto,
    allowComment: tto.allowComment && !creator.data?.commentDisabled,
    allowDuet: tto.allowDuet && !creator.data?.duetDisabled,
    allowStitch: tto.allowStitch && !creator.data?.stitchDisabled,
    brandOrganic: commercial && tto.brandOrganic,
    brandedContent: commercial && tto.brandedContent,
  };
  const checkMedia = media.map((m) =>
    m.bucket === "dispatch-media" && m.type === "image" ? { ...m, path: m.path + ".jpg" } : m,
  );

  const problems: string[] = [];
  if (!items.length) problems.push("Añade al menos un archivo");
  if (uploading) problems.push("Espera a que terminen las subidas");
  if (!ig && !tt) problems.push("Elige Instagram, TikTok o ambos");
  if (ig) {
    if (!igConnected) problems.push("Instagram no está conectado");
    problems.push(
      ...validateDraft({ kind: igKind, caption, media: checkMedia, options: igOptions }).map(
        (e) => "Instagram: " + e,
      ),
    );
  }
  if (tt) {
    if (!ttConnected) problems.push("TikTok no está conectado");
    problems.push(
      ...validateDraft({ kind: ttKind, caption, media: checkMedia, options: ttOptions }).map(
        (e) => "TikTok: " + e,
      ),
    );
    if (commercial && !tto.brandOrganic && !tto.brandedContent)
      problems.push("TikTok: indica si promocionas tu marca, contenido de marca o ambos");
    const max = creator.data?.maxDurationSec;
    const longest = Math.max(
      0,
      ...items.filter((i) => i.type === "video").map((i) => i.duration ?? 0),
    );
    if (max && longest > max)
      problems.push(`TikTok: el vídeo dura ${Math.round(longest)} s y la cuenta admite ${max} s`);
  }

  async function submit() {
    if (problems.length) return toast.error(problems[0]);
    setSending(true);
    try {
      const targets = [
        ...(ig ? [{ kind: igKind, options: igOptions }] : []),
        ...(tt ? [{ kind: ttKind, options: ttOptions }] : []),
      ];
      await createFn({
        data: {
          caption,
          media,
          targets,
          ...(schedule ? { scheduledAt: new Date(schedule).toISOString() } : {}),
          ...(bureau ? { bureau } : {}),
        },
      });
      toast.success(schedule ? "Publicación programada" : "Enviando a las redes…");
      if (!schedule) runFn().catch(() => null);
      setItems([]);
      setCaption("");
      setSchedule("");
      qc.invalidateQueries({ queryKey: ["social-posts"] });
      qc.invalidateQueries({ queryKey: ["social-status"] });
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSending(false);
    }
  }

  const hashtags = (caption.match(/#[\p{L}\p{N}_]+/gu) ?? []).length;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
      <div className="space-y-5">
        {/* Archivos */}
        <section className="space-y-3 rounded-lg border bg-background p-4">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Archivos</h2>
            <div className="flex gap-2">
              <button
                onClick={() => fileInput.current?.click()}
                className="flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-semibold"
              >
                <Upload className="h-4 w-4" /> Subir
              </button>
              <button
                onClick={() => setShowLibrary((s) => !s)}
                className="flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-semibold"
              >
                <Film className="h-4 w-4" /> De corresponsales
              </button>
            </div>
            <input
              ref={fileInput}
              type="file"
              multiple
              accept="video/mp4,video/quicktime,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </header>
          {showLibrary && (
            <div className="max-h-72 overflow-auto rounded border">
              {library.isLoading && <Loading />}
              {library.data?.length === 0 && (
                <p className="p-3 text-sm text-muted-foreground">
                  No hay archivos de corresponsales.
                </p>
              )}
              <ul className="divide-y text-sm">
                {library.data?.map((f: LibraryItem) => (
                  <li key={f.id}>
                    <button
                      onClick={() => addLibrary(f)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-secondary"
                    >
                      {f.media.type === "video" ? (
                        <Film className="h-4 w-4" />
                      ) : (
                        <ImageIcon className="h-4 w-4" />
                      )}
                      <span className="flex-1 truncate">{f.title ?? "Sin noticia asociada"}</span>
                      <span className="text-xs text-muted-foreground">
                        {f.author ?? ""} · {when(f.created_at)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Vídeos MP4/MOV (H.264 y AAC, vertical 9:16 recomendado) o fotos JPEG. Instagram no
              acepta WEBP.
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {items.map((it, i) => (
                <li key={it.key} className="relative overflow-hidden rounded border bg-black/5">
                  {it.type === "video" ? (
                    <video
                      src={it.preview}
                      className="aspect-[9/16] w-full object-cover"
                      muted
                      controls
                      preload="metadata"
                    />
                  ) : (
                    <img src={it.preview} alt="" className="aspect-[9/16] w-full object-cover" />
                  )}
                  <div className="space-y-1 p-2 text-xs">
                    <div className="truncate font-semibold">{it.name}</div>
                    {it.duration != null && (
                      <div className="text-muted-foreground">{Math.round(it.duration)} s</div>
                    )}
                    {it.error ? (
                      <div className="text-destructive">{it.error}</div>
                    ) : it.progress != null && it.progress < 100 ? (
                      <div className="h-1.5 rounded bg-secondary">
                        <div
                          className="h-1.5 rounded bg-primary"
                          style={{ width: `${it.progress}%` }}
                        />
                      </div>
                    ) : null}
                  </div>
                  <div className="absolute right-1 top-1 flex gap-1">
                    {items.length > 1 && (
                      <>
                        <IconBtn onClick={() => move(i, -1)} label="Subir">
                          <ArrowUp className="h-3 w-3" />
                        </IconBtn>
                        <IconBtn onClick={() => move(i, 1)} label="Bajar">
                          <ArrowDown className="h-3 w-3" />
                        </IconBtn>
                      </>
                    )}
                    <IconBtn
                      onClick={() => setItems((l) => l.filter((x) => x.key !== it.key))}
                      label="Quitar"
                    >
                      <X className="h-3 w-3" />
                    </IconBtn>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Texto */}
        <section className="space-y-2 rounded-lg border bg-background p-4">
          <h2 className="font-semibold">Texto</h2>
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            rows={7}
            placeholder="Escribe el texto de la publicación, con menciones y hashtags."
            className="w-full rounded-md border bg-background p-3 text-sm"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{hashtags} hashtags (Instagram: máx. 30)</span>
            <span className={caption.length > IG_CAPTION_MAX ? "text-destructive" : ""}>
              {caption.length}/{IG_CAPTION_MAX}
            </span>
          </div>
        </section>
      </div>

      <aside className="space-y-4">
        {/* Instagram */}
        <section className="space-y-3 rounded-lg border bg-background p-4">
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={ig} onChange={(e) => setIg(e.target.checked)} />{" "}
            Instagram
            {!igConnected && (
              <span className="text-xs font-normal text-destructive">(sin conectar)</span>
            )}
          </label>
          {ig && (
            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap gap-1">
                {(["reel", "story", "image", "carousel"] as Kind[]).map((k) => (
                  <button
                    key={k}
                    onClick={() => setIgKind(k)}
                    className={`rounded px-2.5 py-1 text-xs font-semibold ${igKind === k ? "bg-primary text-primary-foreground" : "border"}`}
                  >
                    {KINDS[k].label}
                  </button>
                ))}
              </div>
              {igKind === "story" && (
                <p className="text-xs text-muted-foreground">
                  Las historias no llevan texto ni enlaces por API; duran 24 h.
                </p>
              )}
              {igKind === "reel" && (
                <>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={shareToFeed}
                      onChange={(e) => setShareToFeed(e.target.checked)}
                    />
                    Mostrar también en el feed
                  </label>
                  <label className="block">
                    <span className="text-xs text-muted-foreground">
                      Portada: segundo del vídeo
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={thumbSec}
                      onChange={(e) => setThumbSec(e.target.value)}
                      className="mt-1 w-full rounded border px-2 py-1"
                      placeholder="0"
                    />
                  </label>
                </>
              )}
              {igKind === "image" && (
                <label className="block">
                  <span className="text-xs text-muted-foreground">
                    Texto alternativo (accesibilidad)
                  </span>
                  <input
                    value={alt}
                    onChange={(e) => setAlt(e.target.value)}
                    className="mt-1 w-full rounded border px-2 py-1"
                  />
                </label>
              )}
              {igKind !== "story" && (
                <label className="block">
                  <span className="text-xs text-muted-foreground">
                    Colaboradores (hasta 3 usuarios, p. ej. elkelbys)
                  </span>
                  <input
                    value={collabs}
                    onChange={(e) => setCollabs(e.target.value)}
                    className="mt-1 w-full rounded border px-2 py-1"
                    placeholder="elkelbys"
                  />
                </label>
              )}
            </div>
          )}
        </section>

        {/* TikTok */}
        <section className="space-y-3 rounded-lg border bg-background p-4">
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={tt} onChange={(e) => setTt(e.target.checked)} /> TikTok
            {!ttConnected && (
              <span className="text-xs font-normal text-destructive">(sin conectar)</span>
            )}
          </label>
          {tt && ttConnected && (
            <div className="space-y-3 text-sm">
              {creator.isLoading && <Loading />}
              {creator.error && (
                <p className="text-xs text-destructive">{(creator.error as Error).message}</p>
              )}
              {creator.data && (
                <div className="flex items-center gap-2 rounded bg-secondary/50 p-2">
                  {creator.data.avatar && (
                    <img src={creator.data.avatar} alt="" className="h-8 w-8 rounded-full" />
                  )}
                  <div className="text-xs">
                    Publicarás como <b>{creator.data.nickname}</b> (@{creator.data.username})
                    {creator.data.maxDurationSec && (
                      <> · vídeos de hasta {creator.data.maxDurationSec} s</>
                    )}
                  </div>
                </div>
              )}
              <div className="text-xs font-semibold">{KINDS[ttKind].label}</div>
              <div className="flex gap-1">
                {(["direct", "inbox"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setTto((o) => ({ ...o, mode: m }))}
                    className={`rounded px-2.5 py-1 text-xs font-semibold ${tto.mode === m ? "bg-primary text-primary-foreground" : "border"}`}
                  >
                    {m === "direct" ? "Publicar directamente" : "Enviar a borradores"}
                  </button>
                ))}
              </div>
              {tto.mode === "inbox" ? (
                <p className="text-xs text-muted-foreground">
                  Llegará una notificación a la app de TikTok para terminar la publicación (texto,
                  sonido, privacidad) en las próximas 24 h.
                </p>
              ) : (
                <>
                  {ttKind === "tiktok_photo" && (
                    <label className="block">
                      <span className="text-xs text-muted-foreground">
                        Título de las fotos (máx. 90)
                      </span>
                      <input
                        value={tto.photoTitle ?? ""}
                        maxLength={90}
                        onChange={(e) => setTto((o) => ({ ...o, photoTitle: e.target.value }))}
                        className="mt-1 w-full rounded border px-2 py-1"
                      />
                    </label>
                  )}
                  <label className="block">
                    <span className="text-xs text-muted-foreground">¿Quién puede verlo?</span>
                    <select
                      value={tto.privacy ?? ""}
                      onChange={(e) =>
                        setTto((o) => ({
                          ...o,
                          privacy: (e.target.value || undefined) as TikTokPrivacy,
                        }))
                      }
                      className="mt-1 w-full rounded border bg-background px-2 py-1"
                    >
                      <option value="">Elige una opción</option>
                      {(creator.data?.privacyOptions ?? []).map((p) => (
                        <option
                          key={p}
                          value={p}
                          disabled={p === "SELF_ONLY" && commercial && !!tto.brandedContent}
                        >
                          {PRIVACY[p as TikTokPrivacy] ?? p}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground">Permitir a los usuarios</span>
                    <Toggle
                      label="Comentar"
                      checked={!!ttOptions.allowComment}
                      disabled={creator.data?.commentDisabled}
                      onChange={(v) => setTto((o) => ({ ...o, allowComment: v }))}
                    />
                    {ttKind === "tiktok_video" && (
                      <>
                        <Toggle
                          label="Dúo"
                          checked={!!ttOptions.allowDuet}
                          disabled={creator.data?.duetDisabled}
                          onChange={(v) => setTto((o) => ({ ...o, allowDuet: v }))}
                        />
                        <Toggle
                          label="Stitch"
                          checked={!!ttOptions.allowStitch}
                          disabled={creator.data?.stitchDisabled}
                          onChange={(v) => setTto((o) => ({ ...o, allowStitch: v }))}
                        />
                      </>
                    )}
                  </div>
                  <div className="space-y-1 rounded border p-2">
                    <Toggle
                      label="Divulgar contenido comercial"
                      checked={commercial}
                      onChange={setCommercial}
                    />
                    {commercial && (
                      <div className="space-y-1 pl-2 text-xs">
                        <Toggle
                          label="Tu marca (promocionas a DelDeporte)"
                          checked={!!tto.brandOrganic}
                          onChange={(v) => setTto((o) => ({ ...o, brandOrganic: v }))}
                        />
                        <Toggle
                          label="Contenido de marca (pagado por un tercero)"
                          checked={!!tto.brandedContent}
                          disabled={tto.privacy === "SELF_ONLY"}
                          onChange={(v) => setTto((o) => ({ ...o, brandedContent: v }))}
                        />
                        {tiktokCommercialLabel(ttOptions) && (
                          <p className="text-muted-foreground">
                            {tiktokCommercialLabel(ttOptions)}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                  {ttKind === "tiktok_video" && (
                    <Toggle
                      label="Hecho con IA"
                      checked={!!tto.aiGenerated}
                      onChange={(v) => setTto((o) => ({ ...o, aiGenerated: v }))}
                    />
                  )}
                  {ttKind === "tiktok_photo" && (
                    <Toggle
                      label="Añadir música automáticamente"
                      checked={!!tto.autoMusic}
                      onChange={(v) => setTto((o) => ({ ...o, autoMusic: v }))}
                    />
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    {tiktokConsentText(ttOptions)} Puede tardar unos minutos en aparecer en el
                    perfil.
                  </p>
                </>
              )}
            </div>
          )}
        </section>

        {/* Programación y envío */}
        <section className="space-y-3 rounded-lg border bg-background p-4 text-sm">
          <label className="block">
            <span className="text-xs text-muted-foreground">
              Corresponsal del vídeo (verá sus cifras en su panel)
            </span>
            <select
              value={bureau}
              onChange={(e) => setBureau(e.target.value)}
              className="mt-1 w-full rounded border bg-background px-2 py-1"
            >
              <option value="">Ninguno · o el autor del archivo</option>
              {(bureaus.data ?? []).map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <CalendarClock className="h-3.5 w-3.5" /> Programar (vacío = ahora)
            </span>
            <input
              type="datetime-local"
              value={schedule}
              onChange={(e) => setSchedule(e.target.value)}
              className="mt-1 w-full rounded border px-2 py-1"
            />
          </label>
          {problems.length > 0 && items.length > 0 && (
            <ul className="space-y-1 text-xs text-amber-700">
              {problems.slice(0, 4).map((p) => (
                <li key={p} className="flex gap-1">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {p}
                </li>
              ))}
            </ul>
          )}
          <button
            onClick={submit}
            disabled={sending || problems.length > 0}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 font-semibold text-primary-foreground disabled:opacity-50"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {schedule ? "Programar" : "Publicar"}
          </button>
        </section>
      </aside>
    </div>
  );
}

// ── Cola ─────────────────────────────────────────────────────────────────────

const STATUS: Record<string, [string, string]> = {
  scheduled: ["Programada", "bg-secondary text-foreground/70"],
  publishing: ["Subiendo", "bg-amber-500/10 text-amber-700"],
  processing: ["Procesando", "bg-amber-500/10 text-amber-700"],
  published: ["Publicada", "bg-primary/10 text-primary"],
  failed: ["Fallida", "bg-destructive/10 text-destructive"],
  cancelled: ["Cancelada", "bg-muted text-muted-foreground"],
};

function Queue({ active }: { active: boolean }) {
  const listFn = useServerFn(listSocialPosts);
  const runFn = useServerFn(runSocialQueue);
  const cancelFn = useServerFn(cancelSocialPost);
  const retryFn = useServerFn(retrySocialPost);
  const assignFn = useServerFn(assignSocialPost);
  const bureausFn = useServerFn(socialBureaus);
  const bureaus = useQuery({
    queryKey: ["social-bureaus"],
    queryFn: () => bureausFn(),
    staleTime: 300_000,
  });
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["social-posts"],
    queryFn: () => listFn({ data: { limit: 60 } }),
    refetchInterval: active ? 8000 : false,
  });
  const rows = data ?? [];
  const pending = rows.some(
    (r: any) =>
      ["publishing", "processing"].includes(r.status) ||
      (r.status === "scheduled" && Date.parse(r.scheduled_at) <= Date.now()),
  );

  // Mientras el panel está abierto, empuja la cola (subidas grandes a TikTok, procesamiento de vídeo).
  useEffect(() => {
    if (!active || !pending) return;
    let stop = false;
    const tick = async () => {
      if (stop) return;
      await runFn().catch(() => null);
      qc.invalidateQueries({ queryKey: ["social-posts"] });
      if (!stop) timer = setTimeout(tick, 6000);
    };
    let timer = setTimeout(tick, 1000);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [active, pending, runFn, qc]);

  async function act(fn: () => Promise<unknown>, ok: string) {
    try {
      await fn();
      toast.success(ok);
      qc.invalidateQueries({ queryKey: ["social-posts"] });
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  if (isLoading) return <Loading />;
  if (!rows.length)
    return <p className="text-sm text-muted-foreground">Todavía no hay publicaciones.</p>;
  return (
    <div className="overflow-hidden rounded-lg border bg-background">
      <ul className="divide-y">
        {rows.map((r: any) => {
          const [label, cls] = STATUS[r.status] ?? [r.status, ""];
          const progress =
            r.status === "publishing" && r.progress?.total
              ? Math.round((100 * (r.progress.next ?? 0)) / r.progress.total)
              : null;
          return (
            <li key={r.id} className="flex flex-wrap items-start gap-3 px-4 py-3 text-sm">
              <span className="w-24 shrink-0 font-semibold">
                {r.platform === "instagram" ? "Instagram" : "TikTok"}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded px-2 py-0.5 text-[11px] font-bold ${cls}`}>
                    {label}
                    {progress != null && ` ${progress}%`}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {KINDS[r.kind as Kind]?.label ?? r.kind} · {r.media?.length ?? 0} archivo(s) ·{" "}
                    {r.status === "published"
                      ? `publicada ${when(r.published_at)}`
                      : `para ${when(r.scheduled_at)}`}
                  </span>
                  {r.progress?.inbox && (
                    <span className="text-xs text-muted-foreground">(en borradores de TikTok)</span>
                  )}
                </div>
                <p className="mt-1 line-clamp-2 text-muted-foreground">
                  {r.caption || "Sin texto"}
                </p>
                {r.error && (
                  <p className="mt-1 text-xs text-destructive">
                    {r.error}
                    {r.status !== "failed" && r.attempts > 0 && ` · reintento ${r.attempts}`}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Corresponsal"
                  title="Corresponsal que verá las cifras de este vídeo"
                  value={r.bureau ?? ""}
                  onChange={(e) =>
                    act(
                      () => assignFn({ data: { id: r.id, bureau: e.target.value || null } }),
                      e.target.value ? "Asignado al corresponsal" : "Asignación quitada",
                    )
                  }
                  className="max-w-40 rounded border bg-background px-1 py-1 text-xs"
                >
                  <option value="">Sin corresponsal</option>
                  {(bureaus.data ?? []).map((b) => (
                    <option key={b.slug} value={b.slug}>
                      {b.name}
                    </option>
                  ))}
                </select>
                {r.permalink && (
                  <a
                    href={r.permalink}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 rounded border px-2 py-1 text-xs"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Ver
                  </a>
                )}
                {r.status === "scheduled" && !r.progress?.publishId && (
                  <button
                    onClick={() => act(() => cancelFn({ data: { id: r.id } }), "Cancelada")}
                    className="rounded border px-2 py-1 text-xs"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                {["failed", "cancelled"].includes(r.status) && (
                  <button
                    onClick={() => {
                      if (
                        r.status === "failed" &&
                        (r.progress?.container || r.progress?.publishId) &&
                        !confirm(
                          "La red llegó a recibir este envío. Comprueba que no se publicó antes de reintentar, o saldrá duplicado. ¿Reintentar?",
                        )
                      )
                        return;
                      act(() => retryFn({ data: { id: r.id } }), "Reintentando");
                    }}
                    className="flex items-center gap-1 rounded border px-2 py-1 text-xs"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Reintentar
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ── Estadísticas ─────────────────────────────────────────────────────────────

const IG_TOTALS: [string, string][] = [
  ["views", "Visualizaciones"],
  ["reach", "Cuentas alcanzadas"],
  ["accounts_engaged", "Cuentas que interactuaron"],
  ["total_interactions", "Interacciones"],
  ["likes", "Me gusta"],
  ["comments", "Comentarios"],
  ["shares", "Compartidos"],
  ["saves", "Guardados"],
];

/** Pestaña de la tabla de Instagram a la que pertenece cada tipo de publicación. */
const viewOf = (type: string) =>
  type === "REELS" ? "reels" : type === "STORY" ? "stories" : "posts";

function Stats({ state }: { state: Status }) {
  const [igView, setIgView] = useState<"reels" | "stories" | "posts">("reels");
  const igFn = useServerFn(instagramInsights);
  const ttFn = useServerFn(tiktokInsights);
  const igOn =
    !!state &&
    (state.accounts.some((a: any) => a.platform === "instagram") || state.legacyInstagram);
  const ttOn = !!state && state.accounts.some((a: any) => a.platform === "tiktok");
  const igQ = useQuery({
    queryKey: ["social-ig-stats"],
    queryFn: () => igFn(),
    enabled: igOn,
    staleTime: 120_000,
  });
  const ttQ = useQuery({
    queryKey: ["social-tt-stats"],
    queryFn: () => ttFn(),
    enabled: ttOn,
    staleTime: 120_000,
  });
  if (!state) return <Loading />;

  const ig = igQ.data?.ok && igQ.data.data.connected ? igQ.data.data : null;
  const tt = ttQ.data?.ok && ttQ.data.data.connected ? ttQ.data.data : null;

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <header className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <BarChart3 className="h-5 w-5" /> Instagram{" "}
            {ig && (
              <span className="text-sm font-normal text-muted-foreground">
                @{ig.profile.username}
              </span>
            )}
          </h2>
          {igOn && (
            <button
              onClick={() => igQ.refetch()}
              className="flex items-center gap-1 rounded border px-2 py-1 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${igQ.isFetching ? "animate-spin" : ""}`} />{" "}
              Actualizar
            </button>
          )}
        </header>
        {!igOn && (
          <p className="text-sm text-muted-foreground">Conecta Instagram en la pestaña Cuentas.</p>
        )}
        {igQ.isLoading && <Loading />}
        {igQ.data && !igQ.data.ok && <p className="text-sm text-destructive">{igQ.data.error}</p>}
        {ig && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Tile label="Seguidores" value={ig.profile.followers} />
              <Tile label="Publicaciones" value={ig.profile.media} />
              <Tile
                label="Publicaciones API en 24 h"
                value={ig.limit.used}
                hint={ig.limit.total ? `de ${ig.limit.total}` : undefined}
              />
              <Tile
                label="Alcance (28 días)"
                value={ig.account.totals.reach ?? sumSeries(ig.account.reach)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {IG_TOTALS.filter(([k]) => k !== "reach").map(([k, l]) => (
                <Tile key={k} label={`${l} (28 días)`} value={ig.account.totals[k] ?? null} />
              ))}
            </div>
            {ig.account.reach.length > 1 && (
              <Bars title="Alcance diario" points={ig.account.reach} />
            )}
            {ig.account.followers.length > 1 && (
              <Bars title="Nuevos seguidores por día" points={ig.account.followers} />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Publicaciones</h3>
              <div className="inline-flex rounded-lg bg-secondary p-1 text-xs font-semibold">
                {(
                  [
                    ["reels", "Reels"],
                    ["stories", "Historias"],
                    ["posts", "Fotos y carruseles"],
                  ] as const
                ).map(([k, l]) => (
                  <button
                    key={k}
                    onClick={() => setIgView(k)}
                    className={
                      "rounded-md px-3 py-1.5 " +
                      (igView === k ? "bg-background shadow" : "text-muted-foreground")
                    }
                  >
                    {l} ({ig.media.filter((m) => viewOf(m.type) === k).length})
                  </button>
                ))}
              </div>
            </div>
            <MediaTable
              rows={ig.media
                .filter((m) => viewOf(m.type) === igView)
                .map((m) => ({
                  id: m.id,
                  thumb: m.thumb,
                  title: m.caption,
                  type:
                    m.type === "REELS"
                      ? "Reel"
                      : m.type === "STORY"
                        ? "Historia"
                        : m.type === "CAROUSEL_ALBUM"
                          ? "Carrusel"
                          : "Foto",
                  at: m.at,
                  link: m.permalink,
                  cols: [
                    m.metrics?.views ?? null,
                    m.metrics?.reach ?? null,
                    m.metrics?.likes ?? m.likes,
                    m.metrics?.comments ?? m.comments,
                    m.metrics?.shares ?? null,
                    m.metrics?.saved ?? null,
                    ...(igView === "reels"
                      ? [
                          m.metrics?.ig_reels_avg_watch_time != null
                            ? Math.round(m.metrics.ig_reels_avg_watch_time / 100) / 10
                            : null,
                        ]
                      : []),
                  ],
                }))}
              heads={[
                "Vistas",
                "Alcance",
                "Me gusta",
                "Coment.",
                "Compart.",
                "Guard.",
                ...(igView === "reels" ? ["T. medio (s)"] : []),
              ]}
              empty={
                igView === "reels"
                  ? "No hay reels entre las últimas publicaciones de la cuenta."
                  : undefined
              }
            />
          </>
        )}
      </section>

      <section className="space-y-4">
        <header className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <BarChart3 className="h-5 w-5" /> TikTok{" "}
            {tt?.profile.username && (
              <span className="text-sm font-normal text-muted-foreground">
                @{tt.profile.username}
              </span>
            )}
          </h2>
          {ttOn && (
            <button
              onClick={() => ttQ.refetch()}
              className="flex items-center gap-1 rounded border px-2 py-1 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${ttQ.isFetching ? "animate-spin" : ""}`} />{" "}
              Actualizar
            </button>
          )}
        </header>
        {!ttOn && (
          <p className="text-sm text-muted-foreground">Conecta TikTok en la pestaña Cuentas.</p>
        )}
        {ttQ.isLoading && <Loading />}
        {ttQ.data && !ttQ.data.ok && <p className="text-sm text-destructive">{ttQ.data.error}</p>}
        {tt && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Tile label="Seguidores" value={tt.profile.followers} />
              <Tile label="Me gusta totales" value={tt.profile.likes} />
              <Tile label="Vídeos" value={tt.profile.videos} />
              <Tile label={`Vistas (últimos ${tt.recent.videos} vídeos)`} value={tt.recent.views} />
            </div>
            <MediaTable
              rows={tt.videos.map((v) => ({
                id: v.id,
                thumb: v.thumb,
                title: v.title,
                type: "Vídeo",
                at: v.at,
                link: v.permalink,
                cols: [v.views, v.likes, v.comments, v.shares],
              }))}
              heads={["Vistas", "Me gusta", "Coment.", "Compart."]}
            />
          </>
        )}
      </section>
    </div>
  );
}

const sumSeries = (s: { value: number }[]) =>
  s.length ? s.reduce((a, p) => a + p.value, 0) : null;

function Bars({ title, points }: { title: string; points: { day: string; value: number }[] }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  return (
    <div className="rounded-lg border bg-background p-4">
      <div className="mb-2 text-sm font-semibold">{title}</div>
      <div className="flex h-28 items-end gap-0.5">
        {points.map((p) => (
          <div
            key={p.day}
            title={`${p.day}: ${fmt(p.value)}`}
            className="flex-1 rounded-t bg-primary/70"
            style={{ height: `${Math.max(2, (100 * p.value) / max)}%` }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
        <span>{points[0]?.day}</span>
        <span>{points[points.length - 1]?.day}</span>
      </div>
    </div>
  );
}

function MediaTable({
  rows,
  heads,
  empty,
}: {
  rows: {
    id: string;
    thumb: string | null;
    title: string;
    type: string;
    at: string | null;
    link: string | null;
    cols: (number | null)[];
  }[];
  heads: string[];
  empty?: string;
}) {
  if (!rows.length)
    return <p className="text-sm text-muted-foreground">{empty ?? "Sin publicaciones."}</p>;
  return (
    <div className="overflow-x-auto rounded-lg border bg-background">
      <table className="w-full text-sm">
        <thead className="bg-secondary/50 text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 text-left">Publicación</th>
            {heads.map((h) => (
              <th key={h} className="px-3 py-2 text-right">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="px-3 py-2">
                <div className="flex items-center gap-2">
                  {r.thumb ? (
                    <img
                      src={r.thumb}
                      alt=""
                      className="h-12 w-9 shrink-0 rounded object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="h-12 w-9 shrink-0 rounded bg-secondary" />
                  )}
                  <div className="min-w-0">
                    <div className="line-clamp-1 max-w-md">{r.title || "Sin texto"}</div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {r.type} · {when(r.at)}
                      {r.link && (
                        <a
                          href={r.link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 underline"
                        >
                          <Link2 className="h-3 w-3" /> abrir
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </td>
              {r.cols.map((c, i) => (
                <td key={i} className="px-3 py-2 text-right tabular-nums">
                  {fmt(c)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Piezas pequeñas ──────────────────────────────────────────────────────────

function Tile({
  label,
  value,
  hint,
}: {
  label: string;
  value: number | null | undefined;
  hint?: string;
}) {
  return (
    <div className="rounded-lg border bg-background p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums">
        {fmt(value)}{" "}
        {hint && <span className="text-sm font-normal text-muted-foreground">{hint}</span>}
      </div>
    </div>
  );
}

function Toggle({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className={`flex items-center gap-2 ${disabled ? "opacity-50" : ""}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
      {disabled && (
        <span className="text-[10px] text-muted-foreground">(desactivado en la cuenta)</span>
      )}
    </label>
  );
}

function IconBtn({
  onClick,
  label,
  children,
}: {
  onClick: () => void;
  label: string;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className="rounded bg-background/90 p-1 shadow"
    >
      {children}
    </button>
  );
}

function Loading() {
  return (
    <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" /> Cargando…
    </div>
  );
}
