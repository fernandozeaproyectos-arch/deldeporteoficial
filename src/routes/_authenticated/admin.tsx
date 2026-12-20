import { getMyRoles } from "@/lib/admin.functions";
import { allowed } from "@/lib/editorial-access";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { supabase } from "@/integrations/supabase/client";
import { LayoutDashboard, FileText, Users, LogOut, Newspaper, ExternalLink, Instagram, MessageSquare, Share2, Eye } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async ({ location }) => {
    const { roles } = await getMyRoles();
    const path = location.pathname.replace(/\/+$/, "");
    const action = (path.startsWith("/admin/chat") || path.startsWith("/admin/corresponsales")) ? "publish"
      : (path.startsWith("/admin/instagram") || path.startsWith("/admin/redes")) ? "instagram"
      : (path.startsWith("/admin/usuarios") || path.startsWith("/admin/talento")) ? "roles"
      : path.endsWith("/nuevo") || path.endsWith("/editar") ? "save" : "cms";
    if (!allowed(roles, action)) throw redirect({ to: "/" });
  },
  head: () => ({ meta: [{ title: "Panel · DelDeporte.com" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: AdminLayout,
});

function AdminLayout() {
  const { user, ready, rolesLoading, isStaff, isAdmin, roles } = useCurrentUser();
  const navigate = useNavigate();

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  }

  if (!ready || rolesLoading) {
    return <div className="p-8 text-sm text-muted-foreground">Cargando…</div>;
  }

  if (!isStaff) {
    return (
      <div className="mx-auto max-w-xl p-8 text-center">
        <h1 className="text-2xl font-bold">Acceso restringido</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Esta sesión ({user?.email}) no tiene rol editorial asignado. Pide al administrador que te asigne un rol.
        </p>
        <button onClick={signOut} className="mt-6 rounded-md border px-4 py-2 text-sm">Cerrar sesión</button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-secondary/30">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r bg-background lg:flex">
        <div className="px-5 py-5 border-b">
          <div className="text-sm font-extrabold uppercase tracking-widest text-primary">DelDeporte CMS</div>
          <div className="mt-1 text-xs text-muted-foreground">{user?.email}</div>
          <div className="mt-2 flex flex-wrap gap-1">
            {roles.map(r => <span key={r} className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary">{r}</span>)}
          </div>
        </div>
        <nav className="flex-1 space-y-1 p-3 text-sm">
          <NavItem to="/admin" icon={<LayoutDashboard className="h-4 w-4" />}>Panel</NavItem>
          <NavItem to="/admin/articulos" icon={<FileText className="h-4 w-4" />}>Artículos</NavItem>
          {allowed(roles, "save") && <NavItem to="/admin/articulos/nuevo" icon={<Newspaper className="h-4 w-4" />}>Nueva noticia</NavItem>}
          {allowed(roles, "instagram") && <NavItem to="/admin/instagram" icon={<Instagram className="h-4 w-4" />}>Instagram</NavItem>}
          {allowed(roles, "instagram") && <NavItem to="/admin/redes" icon={<Share2 className="h-4 w-4" />}>Redes sociales</NavItem>}
          {allowed(roles, "publish") && <NavItem to="/admin/corresponsales" icon={<Users className="h-4 w-4" />}>{isAdmin ? "Colaboradores" : "Corresponsales"}</NavItem>}
          {allowed(roles, "publish") && <NavItem to="/admin/chat" icon={<MessageSquare className="h-4 w-4" />}>Chat y moderación</NavItem>}

          {isAdmin && <a href="/mi-redaccion?vista=colaborador" className="flex items-center gap-2 rounded px-3 py-2 text-primary font-semibold hover:bg-secondary"><Eye className="h-4 w-4" /> Ver como colaborador</a>}
          {isAdmin && <NavItem to="/admin/talento" icon={<Users className="h-4 w-4" />}>Talento</NavItem>}
          {isAdmin && <NavItem to="/admin/usuarios" icon={<Users className="h-4 w-4" />}>Usuarios y roles</NavItem>}
        </nav>
        <div className="border-t p-3 space-y-1 text-sm">
          <Link to="/" target="_blank" className="flex items-center gap-2 rounded px-3 py-2 text-muted-foreground hover:bg-secondary">
            <ExternalLink className="h-4 w-4" /> Ver sitio
          </Link>
          <button onClick={signOut} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-muted-foreground hover:bg-secondary">
            <LogOut className="h-4 w-4" /> Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="lg:ml-60 px-4 py-6 lg:px-8">
        <div className="lg:hidden mb-4 flex flex-wrap gap-2 text-xs">
          <Link to="/admin" className="rounded bg-background px-3 py-1.5 font-semibold">Panel</Link>
          <Link to="/admin/articulos" className="rounded bg-background px-3 py-1.5 font-semibold">Artículos</Link>
          {allowed(roles, "save") && <Link to="/admin/articulos/nuevo" className="rounded bg-primary px-3 py-1.5 font-semibold text-primary-foreground">+ Nuevo</Link>}
          {allowed(roles, "publish") && <a href="/admin/corresponsales" className="rounded bg-background px-3 py-1.5 font-semibold">{isAdmin ? "Colaboradores" : "Corresponsales"}</a>}
          {allowed(roles, "instagram") && <Link to="/admin/instagram" className="rounded bg-background px-3 py-1.5 font-semibold">Instagram</Link>}
          {allowed(roles, "instagram") && <Link to="/admin/redes" className="rounded bg-background px-3 py-1.5 font-semibold">Redes</Link>}
          {isAdmin && <a href="/mi-redaccion?vista=colaborador" className="rounded bg-background px-3 py-1.5 font-semibold text-primary">Ver como colaborador</a>}
          {isAdmin && <a href="/admin/talento" className="rounded bg-background px-3 py-1.5 font-semibold">Talento</a>}
          {isAdmin && <Link to="/admin/usuarios" className="rounded bg-background px-3 py-1.5 font-semibold">Usuarios</Link>}
        </div>
        <Outlet />
      </main>
    </div>
  );
}

function NavItem({ to, icon, children }: { to: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link
      to={to as any}
      className="flex items-center gap-2 rounded px-3 py-2 text-foreground/80 hover:bg-secondary [&.active]:bg-primary [&.active]:text-primary-foreground"
      activeProps={{ className: "active" }}
      activeOptions={{ exact: to === "/admin" }}
    >
      {icon}
      {children}
    </Link>
  );
}