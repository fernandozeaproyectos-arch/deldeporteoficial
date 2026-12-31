import { tr, locale } from "@/lib/i18n/core";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { ChartNoAxesColumn } from "lucide-react";
import { nflFacts } from "@/lib/nfl.functions";
import { BASE_TZ, zoneTimes } from "@/lib/story-facts";
import type { NflFacts as Facts } from "@/lib/nfl.server";

type Story = { title: string; excerpt?: string | null };

export const nflFactsQuery = (article: Story) =>
  queryOptions({
    queryKey: ["nfl-facts", article.title],
    queryFn: () => nflFacts({ data: { title: article.title, excerpt: article.excerpt ?? null } }),
    staleTime: 30 * 60_000,
    retry: false,
  });

function sentences(f: Facts) {
  const out = [tr("{0} tiene marca de {1} en la temporada.", [f.name, f.record])];
  if (f.streak >= 2) out.push(tr("Llega con {0} victorias seguidas.", [f.streak]));
  else if (f.streak <= -2) out.push(tr("Acumula {0} derrotas seguidas.", [-f.streak]));
  return out.join(" ");
}

function Team({ f }: { f: Facts }) {
  const day = f.next
    ? new Intl.DateTimeFormat(locale(), { weekday: "long", day: "numeric", month: "long", timeZone: BASE_TZ }).format(new Date(f.next.kickoff))
    : "";
  return (
    <li className="min-w-0 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-3">
        <img src={f.logo} alt="" width={40} height={40} loading="lazy" className="size-10 object-contain" />
        <h3 className="min-w-0 break-words font-display text-xl leading-tight">{f.name}</h3>
        {f.record && <span className="ml-auto shrink-0 rounded-full bg-secondary px-3 py-1 text-sm font-bold tabular-nums">{f.record}</span>}
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-foreground/90">{sentences(f)}</p>
      {f.next && (
        <div className="mt-3 rounded-lg bg-secondary/70 p-3">
          <p className="text-sm">
            <strong>{tr("Próximo partido")}:</strong> {f.next.home ? `${f.name} vs ${f.next.opponent}` : `${f.name} en ${f.next.opponent}`} ·{" "}
            <span className="first-letter:uppercase">{day}</span>
          </p>
          <ul className="mt-2 grid grid-cols-5 gap-1 text-center">
            {zoneTimes(f.next.kickoff).map((z) => (
              <li key={z.label} className="min-w-0 rounded bg-background px-1 py-1.5" title={z.city}>
                <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{z.label}</span>
                <span className="block text-xs font-semibold tabular-nums">{z.time}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

/** Bloque propio de una nota de NFL: récord, racha y próximo juego de los equipos que nombra. */
export function NflFacts({ article }: { article: Story }) {
  const { data } = useQuery(nflFactsQuery(article));
  if (!data?.length) return null;
  return (
    <section data-story-facts data-nfl aria-labelledby="nfl-facts" className="my-8">
      <h2 id="nfl-facts" className="flex items-center gap-2 font-display text-2xl tracking-wide">
        <ChartNoAxesColumn className="size-5 text-primary" aria-hidden="true" />
        {tr("Los datos de DelDeporte")}
      </h2>
      <ul className={`mt-3 grid gap-3 ${data.length > 1 ? "sm:grid-cols-2" : ""}`}>
        {data.map((f) => <Team key={f.abbr} f={f} />)}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">{tr("Récords y calendario oficiales de la NFL de la temporada regular.")}</p>
    </section>
  );
}
