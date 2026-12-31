import { tr } from "@/lib/i18n/core";
import { PlayerPhoto } from "./PlayerPhoto";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { TeamCrest } from "@/components/analytics/Club";
import { useDebounce } from "@/hooks/use-debounce";
import { LINE_NAME } from "@/lib/profiles/clubs";
import { findProfiles } from "@/lib/profiles/profiles.functions";

/** Clubs, players and competitions; small typing mistakes and missing accents are fine. */
export function useProfileSearch(text: string) {
  const q = text.trim();
  return useQuery({ queryKey: ["profile-search", q], queryFn: () => findProfiles({ data: q.slice(0, 80) }), enabled: q.length >= 2, staleTime: 300_000, placeholderData: keepPreviousData, retry: false });
}
const row = "flex min-h-12 min-w-0 items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm text-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary";
const title = "px-2 pb-1 pt-2 text-xs font-bold text-muted-foreground";

export function ProfileResults({ text, onPick, className = "" }: { text: string; onPick?: () => void; className?: string }) {
  const { data } = useProfileSearch(text);
  if (text.trim().length < 2 || !data || !(data.clubs.length + data.players.length + data.leagues.length)) return null;
  return (
    <div data-profile-results className={className}>
      {data.players.length > 0 && <><p className={title}>{tr("Futbolistas")}</p>{data.players.map((p) => (
        <Link key={p.slug} to="/jugadores/$slug" params={{ slug: p.slug }} onClick={onPick} className={row}><PlayerPhoto photo={p.photo} name={p.name} className="size-9" /><span className="min-w-0"><strong className="block break-words">{p.name}</strong><span className="block text-xs text-muted-foreground">{tr(LINE_NAME[p.line])} · {p.club}</span></span></Link>))}</>}
      {data.clubs.length > 0 && <><p className={title}>{tr("Clubes")}</p>{data.clubs.map((c) => (
        <Link key={c.slug} to="/clubes/$slug" params={{ slug: c.slug }} onClick={onPick} className={row}><TeamCrest name={c.name} className="size-8" /><span className="min-w-0"><strong className="block break-words">{c.name}</strong><span className="block text-xs text-muted-foreground">{c.league}</span></span></Link>))}</>}
      {data.leagues.length > 0 && <><p className={title}>{tr("Competiciones")}</p>{data.leagues.map((l) => (
        <Link key={l.slug} to="/analytics/$liga" params={{ liga: l.slug }} search={{}} onClick={onPick} className={row}><strong>{l.name}</strong><span className="text-xs text-muted-foreground">{tr("Estadísticas")}</span></Link>))}</>}
    </div>
  );
}
export function ProfileFinder() {
  const [text, setText] = useState("");
  const q = useDebounce(text, 200);
  const { data } = useProfileSearch(q);
  const empty = q.trim().length >= 2 && data && !(data.clubs.length + data.players.length + data.leagues.length);
  return (
    <div className="mt-5 max-w-xl">
      <label className="relative block">
        <span className="sr-only">{tr("Buscar un club o un futbolista")}</span>
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-[#5B6570]" aria-hidden="true" />
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={tr("Busca un club o un futbolista")} autoComplete="off"
          className="min-h-12 w-full rounded-full border border-analytics-line bg-white pl-12 pr-4 text-base text-[#0E1217] focus-visible:outline-2 focus-visible:outline-analytics-gold" />
      </label>
      <ProfileResults text={q} className="mt-2 rounded-xl border border-border bg-background p-2" />
      {empty && <p role="status" className="mt-3 text-sm">{tr("No tenemos un perfil con ese nombre todavía.")}</p>}
    </div>
  );
}
