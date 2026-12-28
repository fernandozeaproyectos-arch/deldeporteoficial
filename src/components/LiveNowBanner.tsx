import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { Radio, ArrowRight } from "lucide-react";
import { liveNow } from "@/lib/live-now.functions";
import { lp } from "@/lib/i18n/paths";
import { tr } from "@/lib/i18n/core";

/** Aviso fijo en toda la web mientras un corresponsal está en directo. */
export function LiveNowBanner() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const hidden =
    /^\/(admin|studio|estadisticas-redes|mi-redaccion|mis-estadisticas|login|auth)/.test(path);
  const { data } = useQuery({
    queryKey: ["live-now"],
    queryFn: () => liveNow(),
    enabled: !hidden,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
  const live = data?.[0];
  if (hidden || !live) return null;
  const href = lp(live.href ?? `/corresponsales/${live.bureau}`);
  if (path === href) return null;
  return (
    <a
      href={href}
      className="sticky top-0 z-50 flex items-center justify-center gap-3 bg-red-600 px-4 py-2 text-sm font-bold text-white shadow hover:bg-red-700"
    >
      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2 py-0.5 text-xs font-black tracking-widest">
        <Radio className="h-3.5 w-3.5 animate-pulse" />
        {tr("EN VIVO")}
      </span>
      <span className="min-w-0 truncate">
        {live.name}: {live.title}
      </span>
      <span className="hidden shrink-0 items-center gap-1 underline sm:inline-flex">
        {tr("Ver ahora")} <ArrowRight className="h-4 w-4" />
      </span>
    </a>
  );
}
