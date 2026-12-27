import { TeamCrest } from "@/components/analytics/Club";
import { clubPath } from "@/lib/profiles/clubs";
import type { Spell } from "@/lib/profiles/profiles.server";

/** Spells one after another in the same club become one bar. */
export function joinSpells(list: Spell[]): Spell[] {
  const out: Spell[] = [];
  for (const s of list) {
    const same = out.find((o) => o.team === s.team && o.to !== null && s.from !== null && s.from <= o.to + 1);
    if (same) same.to = s.to === null ? null : Math.max(same.to!, s.to);
    else out.push({ ...s });
  }
  return out;
}
export function Career({ spells, year }: { spells: Spell[]; year: number }) {
  const rows = joinSpells(spells.filter((s) => s.from !== null));
  if (!rows.length) return null;
  const first = Math.min(...rows.map((r) => r.from!)), span = Math.max(1, year - first + 1);
  return (
    <ol className="mt-4 grid gap-3">
      {rows.map((r, i) => {
        const end = r.to ?? year, to = clubPath(r.team);
        const name = to ? <a href={to} className="underline underline-offset-2 hover:text-analytics-signal">{r.team}</a> : r.team;
        return (
          <li key={i} className="min-w-0">
            <div className="flex items-center gap-2 text-sm">
              {!r.national && to && <TeamCrest name={r.team} className="size-6" />}
              <strong className="min-w-0 flex-1 break-words">{name}</strong>
              <span className="shrink-0 text-xs tabular-nums text-analytics-muted">{r.from}{r.to === null ? " – hoy" : r.to === r.from ? "" : ` – ${r.to}`}</span>
            </div>
            <span aria-hidden="true" className="mt-1.5 block h-2 rounded bg-analytics-panel-strong">
              <span className={`analytics-grow block h-full rounded ${r.to === null ? "bg-analytics-signal" : "bg-[#8A929B]"}`} style={{ marginLeft: `${(100 * (r.from! - first)) / span}%`, width: `${Math.max(3, (100 * (end - r.from! + 1)) / span)}%` }} />
            </span>
          </li>
        );
      })}
    </ol>
  );
}
