// Fila compacta de partido con estado reconocible (en vivo, final, hora).
import { router } from 'expo-router';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Fixture } from '@/lib/api';
import { useFavorites } from '@/lib/favorites';
import { matchState, statusLabel } from '@/lib/format';
import { font, radius, space, useTheme } from '@/lib/theme';
import { Crest, LiveDot, T, Tap } from './ui';

export const MatchRow = memo(function MatchRow({ f }: { f: Fixture }) {
  const t = useTheme();
  const { isFavorite } = useFavorites();
  const st = matchState(f);
  const fav = isFavorite(f.home_team_name) || isFavorite(f.away_team_name);
  const score = st === 'pre' || f.home_score == null;
  const label = `${f.home_team_name} ${score ? 'contra' : f.home_score + ' a ' + f.away_score} ${f.away_team_name}, ${statusLabel(f)}`;
  return (
    <Tap
      onPress={() =>
        router.push({ pathname: '/partido/[id]', params: { id: String(f.fixture_id), data: JSON.stringify(f) } })
      }
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[s.row, { borderColor: t.border, backgroundColor: fav ? t.chip : 'transparent' }]}
    >
      <View style={s.status}>
        {st === 'live' && <LiveDot />}
        <T
          variant="small"
          color={st === 'live' ? t.live : st === 'off' ? t.accent : t.muted}
          style={{ fontFamily: font.semibold, textAlign: 'center' }}
          numberOfLines={2}
        >
          {statusLabel(f)}
        </T>
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <Team
          name={f.home_team_name}
          logo={f.home_team_logo}
          goals={score ? null : f.home_score}
          win={st === 'done' && (f.home_score ?? 0) > (f.away_score ?? 0)}
        />
        <Team
          name={f.away_team_name}
          logo={f.away_team_logo}
          goals={score ? null : f.away_score}
          win={st === 'done' && (f.away_score ?? 0) > (f.home_score ?? 0)}
        />
      </View>
      {fav && (
        <T style={{ color: t.accent }} accessibilityLabel="Favorito">
          ★
        </T>
      )}
    </Tap>
  );
});

function Team({ name, logo, goals, win }: { name: string; logo: string | null; goals: number | null; win: boolean }) {
  const t = useTheme();
  return (
    <View style={s.team}>
      <Crest uri={logo} size={20} />
      <T numberOfLines={1} style={{ flex: 1, fontFamily: win ? font.bold : font.regular }}>
        {name}
      </T>
      {goals != null && (
        <T style={{ fontFamily: font.bold, minWidth: 18, textAlign: 'right', color: win ? t.text : t.muted }}>
          {goals}
        </T>
      )}
    </View>
  );
}

export function LeagueHeader({ name, logo, country }: { name: string; logo: string | null; country?: string | null }) {
  const t = useTheme();
  return (
    <View style={[s.league, { backgroundColor: t.bg }]}>
      <Crest uri={logo} size={18} />
      <T variant="label" color={t.text} numberOfLines={1} style={{ flex: 1 }}>
        {name}
        {country ? <T variant="small"> · {country}</T> : null}
      </T>
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 64,
  },
  status: { width: 52, alignItems: 'center', gap: 3 },
  team: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  league: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    paddingBottom: space.sm,
    borderTopLeftRadius: radius.sm,
  },
});
