import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { listChatModeration, moderateChatMessage, setChatBan } from "@/lib/chat.functions";

export const Route = createFileRoute("/_authenticated/admin/chat")({
  head: () => ({
    meta: [{ title: "Moderación del chat · DelDeporte.com" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: AdminChatPage,
});

function AdminChatPage() {
  const qc = useQueryClient();
  const load = useServerFn(listChatModeration);
  const moderate = useServerFn(moderateChatMessage);
  const ban = useServerFn(setChatBan);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-chat-moderation"],
    queryFn: () => load(),
    refetchInterval: 20_000,
  });

  async function run(fn: () => Promise<unknown>, msg: string) {
    try {
      await fn();
      toast.success(msg);
      void qc.invalidateQueries({ queryKey: ["admin-chat-moderation"] });
    } catch (err: any) {
      toast.error(err?.message ?? "Error");
    }
  }

  const messages = data?.messages ?? [];
  const reports = data?.reports ?? [];
  const bans = data?.bans ?? [];
  const reportedIds = new Set(reports.map((r: any) => r.message_id));

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-3xl">Moderación del chat</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Revisa reportes, elimina mensajes, fija mensajes destacados y suspende cuentas.
        </p>
      </header>

      <section>
        <h2 className="mb-2 text-sm font-bold uppercase tracking-widest text-primary">
          Reportes pendientes ({reports.length})
        </h2>
        {reports.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin reportes pendientes.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {reports.map((r: any) => (
              <li key={r.id} className="rounded border border-border bg-card px-3 py-2">
                Mensaje <code className="text-xs">{r.message_id.slice(0, 8)}</code> · motivo: {r.reason}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-bold uppercase tracking-widest text-primary">Últimos mensajes</h2>
        {isLoading && <p className="text-sm text-muted-foreground">Cargando…</p>}
        <ul className="divide-y divide-border rounded border border-border bg-card">
          {messages.map((m: any) => (
            <li key={m.id} className="flex flex-wrap items-start gap-3 px-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold" style={{ color: m.author_color }}>{m.author_name}</span>
                  {m.is_staff && <Tag>Staff</Tag>}
                  {m.pinned && <Tag>Fijado</Tag>}
                  {m.deleted_at && <Tag>Eliminado</Tag>}
                  {reportedIds.has(m.id) && <Tag>Reportado</Tag>}
                  <span className="text-xs text-muted-foreground">
                    {new Date(m.created_at).toLocaleString("es-MX", { timeZone: "America/Mexico_City" })}
                  </span>
                </div>
                <div className="break-words text-foreground">{m.content || "(media)"}</div>
              </div>
              <div className="flex flex-wrap gap-1">
                {m.deleted_at ? (
                  <Btn onClick={() => run(() => moderate({ data: { messageId: m.id, action: "restore" } }), "Mensaje restaurado")}>
                    Restaurar
                  </Btn>
                ) : (
                  <Btn onClick={() => run(() => moderate({ data: { messageId: m.id, action: "delete" } }), "Mensaje eliminado")}>
                    Eliminar
                  </Btn>
                )}
                <Btn
                  onClick={() =>
                    run(
                      () => moderate({ data: { messageId: m.id, action: m.pinned ? "unpin" : "pin" } }),
                      m.pinned ? "Mensaje liberado" : "Mensaje fijado",
                    )
                  }
                >
                  {m.pinned ? "Quitar fijado" : "Fijar"}
                </Btn>
                {m.user_id && (
                  <>
                    <Btn onClick={() => run(() => ban({ data: { userId: m.user_id, hours: 24 } }), "Usuario suspendido 24 h")}>
                      Suspender 24 h
                    </Btn>
                    <Btn onClick={() => run(() => ban({ data: { userId: m.user_id, hours: null } }), "Usuario suspendido")}>
                      Suspender permanente
                    </Btn>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-bold uppercase tracking-widest text-primary">
          Cuentas suspendidas ({bans.length})
        </h2>
        {bans.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ninguna cuenta suspendida.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {bans.map((b: any) => (
              <li key={b.user_id} className="flex items-center gap-3 rounded border border-border bg-card px-3 py-2">
                <code className="text-xs">{b.user_id.slice(0, 8)}</code>
                <span className="text-muted-foreground">
                  {b.reason} · {b.banned_until ? `hasta ${new Date(b.banned_until).toLocaleString("es-MX")}` : "permanente"}
                </span>
                <Btn onClick={() => run(() => ban({ data: { userId: b.user_id, remove: true } }), "Suspensión retirada")}>
                  Retirar
                </Btn>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-primary">
      {children}
    </span>
  );
}

function Btn({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded border border-border px-2 py-1 text-xs font-semibold hover:bg-muted"
    >
      {children}
    </button>
  );
}
