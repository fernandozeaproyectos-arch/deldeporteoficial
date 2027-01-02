import { getMyRoles } from "@/lib/admin.functions";
import { allowed } from "@/lib/editorial-access";
import type { BusinessModule } from "@/lib/admin-navigation";
import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { supabase } from "@/integrations/supabase/client";
import { Languages, LayoutDashboard, FileText, Users, LogOut, Newspaper, ExternalLink, Instagram, MessageSquare, Share2, Eye, CalendarClock, BarChart3, BriefcaseBusiness, Activity, Search, Menu, Globe, ShieldCheck, Radar, Radio, Scissors, ImagePlus } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async ({ location }) => {
    const { roles } = await getMyRoles();
    const path = location.pathname.replace(/\/+$/, "");
    const action = (path.startsWith("/admin/chat") || path.startsWith("/admin/corresponsales")) ? "publish"
      : (path.startsWith("/admin/instagram") || path.startsWith("/admin/redes")) ? "instagram"
      : path.startsWith("/admin/traducciones") ? "translations"
      : path.startsWith("/admin/radar") ? "radar"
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
  const activeModule = useRouterState({select: s => new URLSearchParams(s.location.searchStr).get("modulo")});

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

  const groups = <>
    <NavGroup label="Centro de control">
      <Link to="/admin" search={{}} activeOptions={{ exact:true }} activeProps={{className: activeModule ? "" : "active"}} className="flex items-center gap-2 rounded-md px-3 py-2 text-[13px] font-semibold text-foreground/80 hover:bg-secondary [&.active]:bg-primary [&.active]:text-primary-foreground"><LayoutDashboard className="h-4 w-4 shrink-0"/>Resumen</Link>
      <AnchorItem href="/admin#agenda" icon={<CalendarClock className="h-4 w-4" />}>Agenda editorial</AnchorItem>
      {isAdmin && <BusinessItem modulo="portal" icon={<Activity className="h-4 w-4" />}>Google Analytics</BusinessItem>}
    </NavGroup>
    <NavGroup label="Redacción">
      <NavItem to="/admin/articulos" icon={<FileText className="h-4 w-4" />}>Artículos</NavItem>
      {allowed(roles, "save") && <NavItem to="/admin/articulos/nuevo" icon={<Newspaper className="h-4 w-4" />}>Nueva noticia</NavItem>}
      {allowed(roles, "translations") && <NavItem to="/admin/traducciones" icon={<Languages className="h-4 w-4" />}>Traducciones</NavItem>}
      {allowed(roles, "radar") && <NavItem to="/admin/radar" icon={<Radar className="h-4 w-4" />}>Radar Deportivo</NavItem>}
      {allowed(roles, "publish") && <NavItem to="/admin/chat" icon={<MessageSquare className="h-4 w-4" />}>Chat y moderación</NavItem>}
      <NavItem to="/admin/promesa" icon={<Scissors className="h-4 w-4" />}>La promesa de Kelbys</NavItem>
    </NavGroup>
    {allowed(roles, "publish") && <NavGroup label="Equipo">
      <NavItem to="/admin/corresponsales" icon={<Users className="h-4 w-4" />}>{isAdmin ? "Colaboradores" : "Corresponsales"}</NavItem>
      {isAdmin && <AnchorItem href="/mi-redaccion?vista=colaborador" icon={<Eye className="h-4 w-4" />}>Ver como colaborador</AnchorItem>}
      {isAdmin && <NavItem to="/admin/talento" icon={<Users className="h-4 w-4" />}>Talento</NavItem>}
    </NavGroup>}
    {allowed(roles, "instagram") && <NavGroup label="Redes sociales">
      <NavItem to="/admin/redes" icon={<Share2 className="h-4 w-4" />}>Centro de redes</NavItem>
      <NavItem to="/admin/instagram" icon={<Instagram className="h-4 w-4" />}>Instagram</NavItem>
      {allowed(roles, "publish") && <NavItem to="/admin/fototeca" icon={<ImagePlus className="h-4 w-4" />}>Fototeca</NavItem>}
      <AnchorItem href="/studio" icon={<Share2 className="h-4 w-4" />}>Social Media Studio</AnchorItem>
      {isAdmin && <AnchorItem href="/estadisticas-redes" icon={<BarChart3 className="h-4 w-4" />}>Estadísticas de redes</AnchorItem>}
      {isAdmin && <AnchorItem href="/mi-directo" icon={<Radio className="h-4 w-4" />}>Directos (Restream)</AnchorItem>}
    </NavGroup>}
    {isAdmin && <NavGroup label="Negocio y crecimiento">
      <BusinessItem modulo="portal" icon={<Activity className="h-4 w-4" />}>Estadísticas del portal</BusinessItem>
      <BusinessItem modulo="equipo" icon={<BarChart3 className="h-4 w-4" />}>Estadísticas del equipo</BusinessItem>
      <BusinessItem modulo="seo" icon={<Globe className="h-4 w-4" />}>SEO y posicionamiento</BusinessItem>
      <BusinessItem modulo="comercial" icon={<BriefcaseBusiness className="h-4 w-4" />}>Comercial</BusinessItem>
    </NavGroup>}
    <NavGroup label="Sistema">
      <AnchorItem href="/admin#automatizacion" icon={<Activity className="h-4 w-4" />}>Automatizaciones</AnchorItem>
      {isAdmin && <NavItem to="/admin/usuarios" icon={<ShieldCheck className="h-4 w-4" />}>Usuarios y roles</NavItem>}
    </NavGroup>
  </>;
  return (
    <div className="min-h-screen bg-secondary/30">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r bg-background lg:flex">
        <div className="px-5 py-5 border-b">
          <div className="text-sm font-extrabold uppercase tracking-widest text-primary">DelDeporte CMS</div>
          <div className="mt-1 break-all text-xs text-muted-foreground">{user?.email}</div>
          <div className="mt-2 flex flex-wrap gap-1">
            {roles.map(r => <span key={r} className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary">{r}</span>)}
          </div>
        </div>
        <nav aria-label="Navegación administrativa" className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3 text-sm">{groups}</nav>
        <div className="border-t p-3 space-y-1 text-sm">
          <Link to="/" target="_blank" className="flex items-center gap-2 rounded px-3 py-2 text-muted-foreground hover:bg-secondary">
            <ExternalLink className="h-4 w-4" /> Ver sitio
          </Link>
          <button onClick={signOut} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-muted-foreground hover:bg-secondary">
            <LogOut className="h-4 w-4" /> Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="min-w-0 lg:ml-60 px-3 py-4 sm:px-5 lg:px-8 lg:py-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-background px-3 py-2 sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden="true"/>
            <span className="truncate text-xs font-extrabold uppercase tracking-wide text-primary">DelDeporte CMS</span>
            <span className="hidden rounded bg-secondary px-2 py-1 text-[10px] font-bold uppercase sm:inline">{isAdmin ? "ADMIN" : "REDACCIÓN"}</span>
          </div>
          <form action="/admin/articulos" method="get" className="flex w-full min-w-0 items-center gap-2 rounded-lg border px-2 sm:max-w-sm sm:flex-1">
            <Search size={16} className="shrink-0 text-muted-foreground"/>
            <input name="buscar" type="search" minLength={2} maxLength={100} placeholder="Buscar artículos…" aria-label="Buscar artículos" required className="w-full min-w-0 bg-transparent py-2 text-sm outline-none"/>
            <button type="submit" className="text-xs font-bold text-primary uppercase">Buscar</button>
          </form>
        </div>
        <details className="lg:hidden mb-5 rounded-xl border bg-background">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-3 text-sm font-extrabold uppercase"><span className="flex items-center gap-2"><Menu size={18}/> Menú de administración</span><span aria-hidden="true">+</span></summary>
          <nav aria-label="Menú móvil" className="grid gap-4 border-t p-3 sm:grid-cols-2">{groups}</nav>
          <div className="flex flex-wrap gap-3 border-t p-3 text-sm">
            <Link to="/" target="_blank" className="flex items-center gap-2"><ExternalLink size={15}/> Ver sitio</Link>
            <button onClick={signOut} className="flex items-center gap-2"><LogOut size={15}/> Cerrar sesión</button>
          </div>
        </details>
        <Outlet />
      </main>
    </div>
  );
}

function NavItem({ to, icon, children }: { to: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link
      to={to as any}
      className="flex min-w-0 items-center gap-2 rounded-md px-3 py-2 text-[13px] font-semibold text-foreground/80 transition-colors hover:bg-secondary [&.active]:bg-primary [&.active]:text-primary-foreground"
      activeProps={{ className: "active" }}
      activeOptions={{ exact: to === "/admin" }}
    >
      <span className="shrink-0">{icon}</span>
      <span className="min-w-0">{children}</span>
    </Link>
  );
}
function NavGroup({ label, children }: {label: string; children: React.ReactNode}) {
  return <div className="space-y-1"><h2 className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">{label}</h2>{children}</div>;
}
function AnchorItem({ href, icon, children }: {href: string; icon: React.ReactNode; children: React.ReactNode}) {
  return <a href={href} className="flex items-center gap-2 rounded-md px-3 py-2 text-[13px] font-semibold text-foreground/80 transition-colors hover:bg-secondary"><span className="shrink-0">{icon}</span><span className="min-w-0">{children}</span></a>;
}

function BusinessItem({modulo, icon, children}: {modulo: BusinessModule; icon:React.ReactNode; children:React.ReactNode}) {
  return <Link to="/admin" search={{modulo}} activeOptions={{exact:true,includeSearch:true}} activeProps={{className:"active"}} className="flex min-w-0 items-center gap-2 rounded-md px-3 py-2 text-[13px] font-semibold text-foreground/80 transition-colors hover:bg-secondary [&.active]:bg-primary [&.active]:text-primary-foreground"><span className="shrink-0">{icon}</span><span className="min-w-0">{children}</span></Link>;
}
