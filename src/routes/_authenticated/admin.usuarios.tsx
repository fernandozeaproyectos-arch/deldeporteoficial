import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { listUsersWithRoles, assignRole, removeRole } from "@/lib/admin.functions";
import { toast } from "sonner";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { X } from "lucide-react";

const ROLES = ["admin","editor","redactor","fotografo"] as const;

export const Route = createFileRoute("/_authenticated/admin/usuarios")({
  component: AdminUsers,
});

function AdminUsers() {
  const { isAdmin } = useCurrentUser();
  const fetchUsers = useServerFn(listUsersWithRoles);
  const assign = useServerFn(assignRole);
  const remove = useServerFn(removeRole);
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<(typeof ROLES)[number]>("redactor");

  const { data, isLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => fetchUsers(),
    enabled: isAdmin,
  });

  if (!isAdmin) return <div className="text-sm text-muted-foreground">Solo administradores.</div>;

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    try {
      await assign({ data: { email: email.trim().toLowerCase(), role } });
      toast.success("Rol asignado");
      setEmail("");
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    } catch (err: any) { toast.error(err.message ?? "Error"); }
  }

  async function handleRemove(user_id: string, r: string) {
    try {
      await remove({ data: { user_id, role: r as any } });
      toast.success("Rol retirado");
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    } catch (err: any) { toast.error(err.message ?? "Error"); }
  }

  const users = data?.users ?? [];

  return (
    <div className="space-y-6">
      <header><h1 className="text-2xl font-bold">Usuarios y roles</h1></header>

      <form onSubmit={handleAssign} className="flex flex-wrap items-end gap-2 rounded-lg border bg-background p-4">
        <div className="flex-1 min-w-[220px]">
          <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Correo del usuario</label>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo@deldeporte.com" className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Rol</label>
          <select value={role} onChange={(e) => setRole(e.target.value as any)} className="mt-1 rounded-md border bg-background px-3 py-2 text-sm">
            {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <button className="rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">Asignar</button>
      </form>
      <p className="text-xs text-muted-foreground -mt-3">El usuario debe haber iniciado sesión al menos una vez para aparecer en el sistema.</p>

      <div className="overflow-x-auto rounded-lg border bg-background">
        <table className="min-w-full text-sm">
          <thead className="bg-secondary/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr><th className="px-3 py-2 text-left">Usuario</th><th className="px-3 py-2 text-left">Correo</th><th className="px-3 py-2 text-left">Roles</th></tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && <tr><td colSpan={3} className="px-4 py-6 text-center text-muted-foreground">Cargando…</td></tr>}
            {users.map((u: any) => (
              <tr key={u.id}>
                <td className="px-3 py-2"><div className="flex items-center gap-2">{u.avatar_url && <img src={u.avatar_url} alt="" className="h-6 w-6 rounded-full" />}<span>{u.display_name || "—"}</span></div></td>
                <td className="px-3 py-2 text-xs">{u.email}</td>
                <td className="px-3 py-2"><div className="flex flex-wrap gap-1">
                  {u.roles.length === 0 && <span className="text-xs text-muted-foreground">Sin rol</span>}
                  {u.roles.map((r: string) => (
                    <span key={r} className="inline-flex items-center gap-1 rounded bg-primary/10 px-2 py-0.5 text-[11px] font-bold uppercase text-primary">
                      {r}
                      <button onClick={() => handleRemove(u.id, r)} className="hover:text-red-600" aria-label="Quitar"><X className="h-3 w-3" /></button>
                    </span>
                  ))}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}