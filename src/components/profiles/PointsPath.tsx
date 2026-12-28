import { tr } from "@/lib/i18n/core";
/** Points added match by match, this season against the same stretch of the last one. */
type Props = { now: number[]; before: number[] | null; season: number; calendar?: boolean };
export function PointsPath(props: Props) {
  if (props.now.length < 3) return null;
  // The phone gets its own proportions, so the text keeps its size.
  return (
    <figure className="mt-4">
      <div className="sm:hidden"><Drawing {...props} width={330} /></div>
      <div className="hidden sm:block"><Drawing {...props} width={760} /></div>
    </figure>
  );
}
function Drawing({ now, before, season, calendar, width: W }: Props & { width: number }) {
  const H = 246, L = 34, R = 90, T = 28, B = 30;
  const top = Math.max(10, Math.ceil(Math.max(...now, ...(before ?? [])) / 10) * 10);
  const x = (i: number) => L + ((W - L - R) * i) / Math.max(1, now.length);
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const path = (list: number[]) => [0, ...list].map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  const end = now.at(-1)!, old = before?.at(-1);
  // The two final labels never overlap.
  const gap = old === undefined ? 0 : Math.max(0, 30 - Math.abs(y(end) - y(old))) / 2;
  const up = old !== undefined && end < old ? 1 : -1;
  const name = (s: number) => calendar ? String(s) : `${s}-${String(s + 1).slice(2)}`;
  return (
      <svg viewBox={`0 0 ${W} ${H}`} role="img" className="h-auto w-full" aria-label={tr("Puntos acumulados: {0} en {1} partidos{2}.", [end, now.length, old === undefined ? "" : tr(", frente a {0} en el mismo tramo de la temporada anterior", [old])])}>
        {[0, top / 2, top].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--analytics-line)" />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="13" fill="var(--analytics-muted)">{v}</text>
          </g>
        ))}
        <text x={L} y={H - 6} fontSize="13" fill="var(--analytics-muted)">{tr("Inicio")}</text>
        <text x={W - R} y={H - 6} textAnchor="end" fontSize="13" fill="var(--analytics-muted)">{tr("Partido {0}", [now.length])}</text>
        {before && <path d={path(before)} fill="none" stroke="#8A929B" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />}
        <path d={path(now)} fill="none" stroke="var(--analytics-signal)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(now.length)} cy={y(end)} r="5" fill="var(--analytics-signal)" stroke="var(--analytics-panel)" strokeWidth="2" />
        <text x={x(now.length) + 12} y={y(end) + 1 + gap * up} fontSize="15" fontWeight="800" fill="var(--analytics-ink)">{tr("{0} puntos", [end])}</text>
        <text x={x(now.length) + 12} y={y(end) + 15 + gap * up} fontSize="12" fill="var(--analytics-muted)">{name(season)}</text>
        {old !== undefined && (
          <>
            <text x={x(now.length) + 12} y={y(old) + 1 - gap * up} fontSize="15" fontWeight="700" fill="var(--analytics-muted)">{tr("{0} puntos", [old])}</text>
            <text x={x(now.length) + 12} y={y(old) + 15 - gap * up} fontSize="12" fill="var(--analytics-muted)">{name(season - 1)}</text>
          </>
        )}
      </svg>
  );
}
