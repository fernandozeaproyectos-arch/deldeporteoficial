import { RadarPreview } from "@/components/radar/RadarPreview";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Radio, ArrowRight } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { publicDirectos } from "@/lib/restream.functions";
import { tr } from "@/lib/i18n/core";

export const Route = createFileRoute("/directos")({
  loader: () => publicDirectos(),
  head: ({ loaderData }) => {
    const live = (loaderData ?? []).filter((d) => d.live);
    return {
      meta: [
        { title: (live.length ? "🔴 " : "") + tr("Directos de corresponsales") + " · DelDeporte" },
        {
          name: "description",
          content: tr("Mira en directo a los corresponsales de DelDeporte y comenta con ellos en tiempo real."),
        },
      ],
    };
  },
  component: Directos,
});

function Directos() {
  const initial = Route.useLoaderData();
  // Se revisa cada 30 segundos: quien empieza a emitir aparece arriba solo.
  const { data = [] } = useQuery({
    queryKey: ["directos"],
    queryFn: () => publicDirectos(),
    initialData: initial,
    refetchInterval: 30_000,
  });
  const live = data.filter((d) => d.live);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <header>
          <h1 className="font-display text-4xl uppercase">{tr("Directos")}</h1>
          <p className="mt-1 text-muted-foreground">
            {live.length
              ? tr("Hay corresponsales emitiendo ahora mismo. Entra, mira y comenta en vivo.")
              : tr("Ahora no hay nadie en directo. Entra en la página de cada corresponsal: el directo aparece solo en cuanto empieza.")}
          </p>
        </header>
        {!data.length ? (
          <p className="rounded-xl border p-6 text-center text-muted-foreground">{tr("Pronto, directos de nuestros corresponsales.")}</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((d) => (
              <li key={d.slug}>
                <Link
                  to="/directo/$slug"
                  params={{ slug: d.slug }}
                  className={
                    "group flex h-full items-center gap-4 rounded-xl border p-4 transition-colors hover:border-primary " +
                    (d.live ? "border-red-500 bg-red-50 dark:bg-red-950/30" : "bg-card")
                  }
                >
                  {d.portrait ? (
                    <img src={d.portrait} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover" loading="lazy" />
                  ) : (
                    <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-secondary font-display text-2xl">
                      {d.name.slice(0, 1)}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    {d.live && (
                      <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-black tracking-widest text-white">
                        <Radio className="h-3 w-3 animate-pulse" /> {tr("EN VIVO")}
                      </span>
                    )}
                    <span className="block truncate font-bold">{d.name}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {d.live ? d.title || tr("En directo ahora") : tr("Ver su página de directo")}
                    </span>
                  </span>
                  <ArrowRight className="h-5 w-5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <RadarPreview className="mx-auto mb-14 mt-12 max-w-[1400px] px-4" />
      <SiteFooter />
    </>
  );
}
