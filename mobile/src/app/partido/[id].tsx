// Detalle de partido: marcador, estado, datos del encuentro y análisis previo cuando existe.
import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Comparison } from '@/components/comparison';
import { Card, Crest, EmptyState, ErrorState, ListSkeleton, LiveDot, SectionTitle, T, Tap } from '@/components/ui';
import { ANALYTICS_LEAGUES, api, type Fixture } from '@/lib/api';
import { useFavorites } from '@/lib/favorites';
import { ago, dayKey, matchState, statusLabel } from '@/lib/format';
import { font, HIT, radius, space, useTheme } from '@/lib/theme';

export default function Partido() {
  const t = useTheme();
  const { id, data } = useLocalSearchParams<{ id: string; data?: string }>();
  const seed = useMemo<Fixture | null>(() => {
    try {
      return data ? (JSON.parse(data) as Fixture) : null;
    } catch {
      return null;
    }
  }, [data]);
  // Refresca el partido desde el calendario de su día (misma fuente que la lista).
  const day = seed ? dayKey(new Date(seed.kickoff_at)) : undefined;
  const q = useQuery({
    queryKey: ['fixtures', 'day', day],
    queryFn: () => api.fixtures({ view: 'calendar', date: day!, limit: 100 }),
    enabled: !!day,
    refetchInterval: seed && matchState(seed) === 'live' ? 60_000 : false,
  });
  const f = q.data?.fixtures.find((x) => String(x.fixture_id) === id) ?? seed;
  const supported = !!f && ANALYTICS_LEAGUES.some((l) => l.id === f.league_id);
  const pre = !!f && matchState(f) === 'pre';
  const an = useQuery({
    queryKey: ['analytics', 'fixture', id],
    queryFn: () => api.analytics({ league: f!.league_id, fixture: Number(id), window: 10 }),
    enabled: supported && pre,
    staleTime: 10 * 60_000,
  });

  if (!f)
    return q.isPending ? (
      <ListSkeleton rows={3} />
    ) : (
      <ErrorState error={q.error ?? new Error('Partido no encontrado')} onRetry={() => q.refetch()} />
    );
  const st = matchState(f);
  return (
    <ScrollView
      contentContainerStyle={{ paddingBottom: space.xxl }}
      refreshControl={
        <RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={t.primary} />
      }
    >
      <View style={[s.board, { backgroundColor: t.navy }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
          <Crest uri={f.league_logo} size={16} />
          <T variant="small" color="#D6E2F5">
            {f.league_name}
            {f.round ? ` · ${f.round}` : ''}
          </T>
        </View>
        <View style={s.teams}>
          <Side name={f.home_team_name} logo={f.home_team_logo} />
          <View style={{ alignItems: 'center', gap: 4, minWidth: 96 }}>
            {st === 'pre' ? (
              <T variant="display" color="#fff" style={{ fontSize: 34 }}>
                {statusLabel(f)}
              </T>
            ) : (
              <T
                variant="display"
                color="#fff"
                style={{ fontSize: 48, lineHeight: 50 }}
                accessibilityLabel={`${f.home_score} a ${f.away_score}`}
              >
                {f.home_score ?? '-'} - {f.away_score ?? '-'}
              </T>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {st === 'live' && <LiveDot />}
              <T variant="small" color={st === 'live' ? '#FF8A8C' : '#D6E2F5'} style={{ fontFamily: font.semibold }}>
                {st === 'pre'
                  ? new Date(f.kickoff_at).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'short' })
                  : statusLabel(f)}
              </T>
            </View>
          </View>
          <Side name={f.away_team_name} logo={f.away_team_logo} />
        </View>
      </View>

      <SectionTitle title="Datos del partido" />
      <Card style={{ marginHorizontal: space.lg, padding: space.lg, gap: 8 }}>
        <Info
          k="Inicio (tu hora)"
          v={new Date(f.kickoff_at).toLocaleString('es', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          })}
        />
        {f.venue && <Info k="Estadio" v={f.venue} />}
        {f.country && <Info k="País" v={f.country} />}
        <Info k="Estado" v={f.status_long ?? f.status_short} />
        <Info
          k="Última actualización"
          v={ago(q.data?.fixtures.find((x) => String(x.fixture_id) === id)?.updated_at ?? f.updated_at)}
        />
      </Card>

      <SectionTitle title="Alineaciones y eventos" />
      <View style={{ paddingHorizontal: space.lg }}>
        <Card>
          <EmptyState
            title="Aún no disponibles"
            body="DelDeporte todavía no guarda alineaciones, goles minuto a minuto ni estadísticas de este partido. No mostramos datos que no podamos verificar."
          />
        </Card>
      </View>

      {supported && pre && (
        <>
          <SectionTitle title="Análisis previo" />
          <View style={{ paddingHorizontal: space.lg }}>
            {an.isPending ? (
              <ListSkeleton rows={3} />
            ) : an.data ? (
              <Comparison d={an.data} />
            ) : (
              <ErrorState error={an.error} onRetry={() => an.refetch()} />
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

function Side({ name, logo }: { name: string; logo: string | null }) {
  const { isFavorite, toggle } = useFavorites();
  const fav = isFavorite(name);
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
      <Crest uri={logo} size={52} />
      <T color="#fff" style={{ fontFamily: font.semibold, textAlign: 'center' }} numberOfLines={2}>
        {name}
      </T>
      <Tap
        onPress={() => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          toggle(name);
        }}
        haptic={false}
        accessibilityRole="button"
        accessibilityLabel={fav ? `Dejar de seguir a ${name}` : `Seguir a ${name}`}
        style={s.follow}
      >
        <T variant="small" color={fav ? '#F2B13A' : '#fff'} style={{ fontFamily: font.semibold }}>
          {fav ? '★ Siguiendo' : '☆ Seguir'}
        </T>
      </Tap>
    </View>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
      <T variant="small">{k}</T>
      <T style={{ flexShrink: 1, textAlign: 'right' }}>{v}</T>
    </View>
  );
}

const s = StyleSheet.create({
  board: { padding: space.lg, gap: space.lg, borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  teams: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  follow: {
    minHeight: HIT - 8,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
    justifyContent: 'center',
  },
});
