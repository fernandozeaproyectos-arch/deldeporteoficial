import { allowed } from "@/lib/editorial-access";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyRoles } from "@/lib/admin.functions";

export function useCurrentUser() {
  const [user, setUser] = useState<any>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setUser(s?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const fetchRoles = useServerFn(getMyRoles);
  const rolesQuery = useQuery({
    queryKey: ["my-roles", user?.id],
    queryFn: () => fetchRoles(),
    enabled: !!user?.id,
    staleTime: 60_000,
  });

  return {
    user,
    ready,
    rolesLoading: !!user?.id && rolesQuery.isPending,
    roles: rolesQuery.data?.roles ?? [],
    isStaff: allowed(rolesQuery.data?.roles ?? [], "cms"),
    isAdmin: allowed(rolesQuery.data?.roles ?? [], "roles"),
    isEditor: allowed(rolesQuery.data?.roles ?? [], "publish"),
  };
}