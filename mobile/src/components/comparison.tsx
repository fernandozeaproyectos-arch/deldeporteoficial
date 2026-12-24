// Comparativa de dos equipos a partir de /api/public/analytics/football.
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { Analysis } from '@/lib/api';
import { num, pct } from '@/lib/format';
import { font, space, useTheme } from '@/lib/theme';
import { CompareBar, FormStrip, GoalsTrend } from './charts';
import { Card, T } from './ui';

export function Comparison({ d }: { d: Analysis }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const a = d.a,
    b = d.b;
  if (!a || !b) return <T variant="small">No hay datos suficientes de estos equipos.</T>;
  const A = a.summary,
    B = b.summary;
  const h = d.h2hRecord;
  return (
    <View style={{ gap: space.md }}>
      <Card style={s.card}>
        <View style={s.names}>
          <T variant="title" color={t.primary} numberOfLines={2} style={{ flex: 1 }}>
            {a.team.name}
          </T>
          <T variant="label">vs</T>
          <T variant="title" color={t.navy} numberOfLines={2} style={{ flex: 1, textAlign: 'right' }}>
            {b.team.name}
          </T>
        </View>
        <T variant="small">
          Últimos {A.sample} y {B.sample} partidos con marcador confirmado
        </T>
        <CompareBar label="Puntos por partido" a={A.pointsAvg} b={B.pointsAvg} fmt={(v) => num(v)} />
        <CompareBar label="Goles a favor / partido" a={A.gfAvg} b={B.gfAvg} fmt={(v) => num(v)} />
        <CompareBar label="Goles en contra / partido" a={A.gaAvg} b={B.gaAvg} fmt={(v) => num(v)} lowerBetter />
        <CompareBar label="Victorias" a={A.winRate} b={B.winRate} fmt={pct} />
        <CompareBar label="Porterías a cero" a={A.cleanSheetRate} b={B.cleanSheetRate} fmt={pct} />
        <CompareBar label="Ambos marcan" a={A.bothScoredRate} b={B.bothScoredRate} fmt={pct} neutral />
        <CompareBar label="Más de 2.5 goles" a={A.over25Rate} b={B.over25Rate} fmt={pct} neutral />
      </Card>

      {[a, b].map((side, i) => (
        <Card key={side.team.id} style={s.card}>
          <T variant="title" color={i ? t.navy : t.primary}>
            Forma de {side.team.name}
          </T>
          <T variant="small">
            {side.summary.wins}G · {side.summary.draws}E · {side.summary.losses}P · racha sin perder:{' '}
            {side.summary.unbeatenStreak}
          </T>
          {side.summary.games.length ? (
            <>
              <FormStrip games={side.summary.games} />
              <GoalsTrend games={side.summary.games} width={width - space.lg * 4} />
            </>
          ) : (
            <T variant="small">Sin partidos visibles en esta fuente.</T>
          )}
        </Card>
      ))}

      <Card style={s.card}>
        <T variant="title">Cara a cara</T>
        {h.sample ? (
          <T>
            {h.sample} partidos: <T style={{ fontFamily: font.bold, color: t.primary }}>{h.wins}</T> victorias de{' '}
            {a.team.name}, <T style={{ fontFamily: font.bold }}>{h.draws}</T> empates y{' '}
            <T style={{ fontFamily: font.bold, color: t.navy }}>{h.losses}</T> de {b.team.name} ({h.gf}-{h.ga}).
          </T>
        ) : (
          <T variant="small">No se enfrentaron en el periodo disponible.</T>
        )}
      </Card>
      {d.visibleResults != null && (
        <T variant="small">
          Por licencia solo se muestran los últimos {d.visibleResults} resultados de cada club; las cifras usan todos
          los partidos.
        </T>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { padding: space.lg, gap: space.md },
  names: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
