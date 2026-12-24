// Analytics: forma, comparativas y tendencias con datos reales del portal.
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal, FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RankBars } from '@/components/charts';
import { Comparison } from '@/components/comparison';
import { TabHeader } from '@/components/screen';
import { Card, Chip, EmptyState, ErrorState, ListSkeleton, SectionTitle, T, Tap } from '@/components/ui';
import { ANALYTICS_LEAGUES, api } from '@/lib/api';
import { useFavorites } from '@/lib/favorites';
import { ago } from '@/lib/format';
import { font, HIT, radius, space, useTheme } from '@/lib/theme';

export default function Analytics() {
  const t = useTheme();
  const [league, setLeague] = useState<number>(140);
  const [win, setWin] = useState<5 | 10 | 20>(10);
  const [teamA, setTeamA] = useState<number | undefined>();
  const [teamB, setTeamB] = useState<number | undefined>();
  const [fixture, setFixture] = useState<number | undefined>();
  const [picker, setPicker] = useState<'a' | 'b' | null>(null);

  const q = useQuery({
    queryKey: ['analytics', league, win, teamA, teamB, fixture],
    queryFn: () => api.analytics({ league, window: win, teamA, teamB, fixture }),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
  const d = q.data;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <TabHeader title="Analytics" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: space.xxl }}
        refreshControl={
          <RefreshControl
            refreshing={q.isRefetching}
            onRefresh={() => void q.refetch()}
            tintColor={t.primary}
            colors={[t.primary]}
          />
        }
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          {ANALYTICS_LEAGUES.map((l) => (
            <Chip
              key={l.id}
              label={l.name}
              active={l.id === league}
              onPress={() => {
                setLeague(l.id);
                setTeamA(undefined);
                setTeamB(undefined);
                setFixture(undefined);
              }}
            />
          ))}
        </ScrollView>
        <View style={[s.chips, { paddingTop: 0 }]}>
          {([5, 10, 20] as const).map((w) => (
            <Chip key={w} label={`Últimos ${w}`} active={w === win} onPress={() => setWin(w)} />
          ))}
        </View>

        {q.isPending ? (
          <ListSkeleton rows={6} />
        ) : q.isError && !d ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !d || !d.teams.length ? (
          <EmptyState
            title="Sin datos para esta competición"
            body="Prueba con otra liga o con una ventana más corta."
          />
        ) : (
          <View style={{ opacity: q.isPlaceholderData ? 0.5 : 1 }}>
            {!!d.upcoming.length && (
              <>
                <SectionTitle title="Próximos partidos" />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
                  {d.upcoming.map((u) => (
                    <Tap
                      key={u.fixture_id}
                      onPress={() => {
                        setFixture(u.fixture_id);
                        setTeamA(u.home_team_id);
                        setTeamB(u.away_team_id);
                      }}
                      accessibilityLabel={`Comparar ${u.home_team_name} y ${u.away_team_name}`}
                    >
                      <Card style={[s.up, fixture === u.fixture_id && { borderColor: t.primary, borderWidth: 2 }]}>
                        <T variant="small">
                          {new Date(u.kickoff_at).toLocaleString('es', {
                            weekday: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </T>
                        <T numberOfLines={1} style={{ fontFamily: font.semibold }}>
                          {u.home_team_name}
                        </T>
                        <T numberOfLines={1} style={{ fontFamily: font.semibold }}>
                          {u.away_team_name}
                        </T>
                      </Card>
                    </Tap>
                  ))}
                </ScrollView>
              </>
            )}

            <SectionTitle title="Comparativa" />
            <View style={[s.chips, { paddingTop: 0 }]}>
              <TeamButton label={d.a?.team.name ?? 'Equipo A'} color={t.primary} onPress={() => setPicker('a')} />
              <TeamButton label={d.b?.team.name ?? 'Equipo B'} color={t.navy} onPress={() => setPicker('b')} />
            </View>
            <View style={{ paddingHorizontal: space.lg }}>
              <Comparison d={d} />
            </View>

            {!!d.ranking.length && (
              <>
                <SectionTitle title="Más regulares" />
                <Card style={{ marginHorizontal: space.lg, padding: space.lg, gap: space.sm }}>
                  <T variant="small">Puntos por partido en los últimos {win} encuentros</T>
                  <RankBars
                    rows={d.ranking.map((r) => ({ label: r.team.name, value: r.pointsAvg }))}
                    unit="puntos por partido"
                  />
                </Card>
              </>
            )}

            <View style={{ padding: space.lg, gap: 6 }}>
              <T variant="small">
                {d.coverage.matches} partidos · {d.coverage.teams} equipos
                {d.coverage.updatedAt ? ` · actualizado ${ago(d.coverage.updatedAt)}` : ''}
              </T>
              <T variant="small">Fuente: {d.source}</T>
              <T variant="small">Datos históricos observados, no pronósticos ni consejos de apuesta.</T>
            </View>
          </View>
        )}
      </ScrollView>
      <TeamPicker
        open={picker !== null}
        teams={d?.teams ?? []}
        onClose={() => setPicker(null)}
        onPick={(id) => {
          setFixture(undefined);
          if (picker === 'a') setTeamA(id);
          else setTeamB(id);
          setPicker(null);
        }}
      />
    </View>
  );
}

function TeamButton({ label, color, onPress }: { label: string; color: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Tap
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint="Elegir equipo"
      style={[s.teamBtn, { borderColor: color, backgroundColor: t.card }]}
    >
      <T numberOfLines={1} style={{ fontFamily: font.semibold, color, flexShrink: 1 }}>
        {label}
      </T>
      <T color={color}>▾</T>
    </Tap>
  );
}

function TeamPicker({
  open,
  teams,
  onClose,
  onPick,
}: {
  open: boolean;
  teams: { id: number; name: string; games: number }[];
  onClose: () => void;
  onPick: (id: number) => void;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { isFavorite } = useFavorites();
  const sorted = [...teams].sort(
    (a, b) => Number(isFavorite(b.name)) - Number(isFavorite(a.name)) || a.name.localeCompare(b.name, 'es'),
  );
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: t.bg, paddingBottom: insets.bottom }}>
        <View style={[s.sheetHead, { borderColor: t.border }]}>
          <T variant="title">Elige un equipo</T>
          <Tap onPress={onClose} hitSlop={12} accessibilityRole="button">
            <T color={t.primary} style={{ fontFamily: font.semibold }}>
              Cerrar
            </T>
          </Tap>
        </View>
        <FlatList
          data={sorted}
          keyExtractor={(x) => String(x.id)}
          renderItem={({ item }) => (
            <Tap
              onPress={() => onPick(item.id)}
              style={[s.teamRow, { borderColor: t.border }]}
              accessibilityRole="button"
            >
              <T style={{ flex: 1 }}>{item.name}</T>
              {isFavorite(item.name) && <T style={{ color: t.accent }}>★</T>}
              <T variant="small">{item.games} PJ</T>
            </Tap>
          )}
        />
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  chips: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  up: { width: 170, padding: space.md, gap: 2 },
  teamBtn: {
    flex: 1,
    minHeight: HIT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  sheetHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: HIT + 4,
    paddingHorizontal: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
