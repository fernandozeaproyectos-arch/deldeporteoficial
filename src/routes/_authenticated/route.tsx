import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    if(location.pathname==="/mi-redaccion" && /^[a-f0-9-]{36}$/.test(location.hash)) {
      try {
        sessionStorage.setItem("dispatch-ticket", location.hash);
        history.replaceState(history.state, "", location.pathname);
      } catch { /* Keep the fragment available for an existing session. */ }
    }
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({ to: "/auth", search: { redirect: location.pathname==="/mi-redaccion"?"/mi-redaccion":location.href } });
    }
    return { user: data.user };
  },
  component: () => <Outlet />,
});