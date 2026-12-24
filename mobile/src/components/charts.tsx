// Gráficas táctiles ligeras (react-native-svg): comparativa, forma y tendencia.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import type { Game } from '@/lib/api';
import { font, radius, space, useTheme } from '@/lib/theme';
import { T, Tap } from './ui';

/** Barra enfrentada A vs B para una métrica; `lowerBetter` invierte qué lado destaca. */
export function CompareBar({
  label,
  a,
  b,
  fmt,
  lowerBetter,
  neutral,
}: {
  label: string;
  a: number | null;
  b: number | null;
  fmt: (v: number | null) => string;
  lowerBetter?: boolean;
  /** Métrica descriptiva (sin mejor ni peor): no se resalta ningún lado. */
  neutral?: boolean;
}) {
  const t = useTheme();
  const total = (a ?? 0) + (b ?? 0) || 1;
  const wa = ((a ?? 0) / total) * 100;
  const better = neutral || a == null || b == null || a === b ? 0 : a > b !== !!lowerBetter ? -1 : 1;
  return (
    <View style={{ gap: 6 }} accessible accessibilityLabel={`${label}: ${fmt(a)} frente a ${fmt(b)}`}>
      <View style={s.cmpHead}>
        <T style={{ fontFamily: better === -1 ? font.bold : font.regular, color: better === -1 ? t.primary : t.text }}>
          {fmt(a)}
        </T>
        <T variant="small">{label}</T>
        <T style={{ fontFamily: better === 1 ? font.bold : font.regular, color: better === 1 ? t.navy : t.text }}>
          {fmt(b)}
        </T>
      </View>
      <View style={[s.track, { backgroundColor: t.chip }]}>
        <View style={{ width: `${wa}%`, backgroundColor: t.primary, opacity: better === 1 ? 0.45 : 1 }} />
        <View style={{ flex: 1, backgroundColor: t.navy, opacity: better === -1 ? 0.45 : 1 }} />
      </View>
    </View>
  );
}

const RESULT = { G: 'Victoria', E: 'Empate', P: 'Derrota' } as const;

/** Forma reciente: un círculo por partido, toca para ver el resultado. */
export function FormStrip({ games }: { games: Game[] }) {
  const t = useTheme();
  const [sel, setSel] = useState<number | null>(null);
  const color = { G: t.primary, E: t.muted, P: t.live };
  const g = sel != null ? games[sel] : null;
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {games.map((x, i) => (
          <Tap
            key={x.id}
            onPress={() => setSel(sel === i ? null : i)}
            accessibilityLabel={`${RESULT[x.result]} ${x.gf}-${x.ga} contra ${x.opponent}`}
            style={[s.dot, { backgroundColor: color[x.result], borderColor: sel === i ? t.text : 'transparent' }]}
          >
            <T variant="small" color="#fff" style={{ fontFamily: font.bold }}>
              {x.result}
            </T>
          </Tap>
        ))}
      </View>
      {g && (
        <T variant="small" color={t.text}>
          {new Date(g.date).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })} ·{' '}
          {g.venue === 'home' ? 'Local' : 'Visitante'} vs {g.opponent}: {g.gf}-{g.ga}
        </T>
      )}
    </View>
  );
}

/** Goles a favor y en contra por partido (del más antiguo al más reciente). Toca un punto. */
export function GoalsTrend({ games, width }: { games: Game[]; width: number }) {
  const t = useTheme();
  const list = [...games].reverse();
  const [sel, setSel] = useState<number | null>(null);
  if (list.length < 2) return <T variant="small">Hacen falta al menos 2 partidos para la tendencia.</T>;
  const H = 140,
    P = 14;
  const max = Math.max(1, ...list.flatMap((g) => [g.gf, g.ga]));
  const x = (i: number) => P + (i / (list.length - 1)) * (width - 2 * P);
  const y = (v: number) => H - P - (v / max) * (H - 2 * P);
  const path = (k: 'gf' | 'ga') => list.map((g, i) => `${i ? 'L' : 'M'}${x(i)} ${y(g[k])}`).join(' ');
  const g = sel != null ? list[sel] : null;
  return (
    <View style={{ gap: space.sm }}>
      <View
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) =>
          setSel(Math.round(((e.nativeEvent.locationX - P) / (width - 2 * P)) * (list.length - 1)))
        }
        onResponderMove={(e) =>
          setSel(
            Math.max(
              0,
              Math.min(
                list.length - 1,
                Math.round(((e.nativeEvent.locationX - P) / (width - 2 * P)) * (list.length - 1)),
              ),
            ),
          )
        }
        accessible
        accessibilityLabel={`Tendencia de goles en ${list.length} partidos`}
      >
        <Svg width={width} height={H}>
          {Array.from({ length: max + 1 }, (_, v) => (
            <Line
              key={v}
              x1={P}
              x2={width - P}
              y1={y(v)}
              y2={y(v)}
              stroke={t.border}
              strokeWidth={StyleSheet.hairlineWidth}
            />
          ))}
          {sel != null && <Rect x={x(sel) - 1} y={P / 2} width={2} height={H - P} fill={t.border} />}
          <Path d={path('ga')} stroke={t.live} strokeWidth={2.5} fill="none" />
          <Path d={path('gf')} stroke={t.primary} strokeWidth={2.5} fill="none" />
          {list.map((g, i) => (
            <Circle key={i} cx={x(i)} cy={y(g.gf)} r={sel === i ? 5 : 3} fill={t.primary} />
          ))}
        </Svg>
      </View>
      <T variant="small" color={g ? t.text : t.muted}>
        {g
          ? `${new Date(g.date).toLocaleDateString('es', { day: 'numeric', month: 'short' })} vs ${g.opponent}: ${g.gf} a favor, ${g.ga} en contra`
          : '● Goles a favor  ● Goles en contra · desliza sobre la gráfica'}
      </T>
    </View>
  );
}

/** Barras horizontales para un ranking. */
export function RankBars({ rows, unit }: { rows: { label: string; value: number | null }[]; unit: string }) {
  const t = useTheme();
  const max = Math.max(0.01, ...rows.map((r) => r.value ?? 0));
  return (
    <View style={{ gap: 8 }}>
      {rows.map((r, i) => (
        <View
          key={r.label}
          style={{ gap: 3 }}
          accessible
          accessibilityLabel={`${i + 1}. ${r.label}: ${r.value?.toFixed(2) ?? 'sin dato'} ${unit}`}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T variant="small" color={t.text} numberOfLines={1} style={{ flex: 1 }}>
              {i + 1}. {r.label}
            </T>
            <T variant="small" color={t.text} style={{ fontFamily: font.bold }}>
              {r.value?.toFixed(2) ?? '—'}
            </T>
          </View>
          <View style={[s.track, { backgroundColor: t.chip, height: 8 }]}>
            <View
              style={{
                width: `${((r.value ?? 0) / max) * 100}%`,
                backgroundColor: i === 0 ? t.accent : t.primary,
                borderRadius: radius.pill,
              }}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  cmpHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: { flexDirection: 'row', height: 10, borderRadius: radius.pill, overflow: 'hidden' },
  dot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
});
