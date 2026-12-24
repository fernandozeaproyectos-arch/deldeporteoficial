// Partidos por fecha (deslizar para cambiar de día), filtros y tablas de posiciones.
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { LeagueHeader, MatchRow } from '@/components/match';
import { TabHeader } from '@/components/screen';
import { Chip, Crest, EmptyState, ErrorState, ListSkeleton, T, Tap } from '@/components/ui';
import { api, type Fixture, type Standings } from '@/lib/api';
import { useFavorites } from '@/lib/favorites';
import { ago, dayKey, dayLabel, matchState } from '@/lib/format';
import { font, radius, space, useTheme } from '@/lib/theme';

const PAST = 7,
  FUTURE = 7;
const DAYS = Array.from({ length: PAST + FUTURE + 1 }, (_, i) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + i - PAST);
  return d;
});
type Filter = 'all' | 'live' | 'fav';

export default function Partidos() {
  const t = useTheme();
  const [mode, setMode] = useState<'matches' | 'table'>('matches');
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <TabHeader
        title="Partidos"
        right={
          <View style={[s.segment, { backgroundColor: t.chip }]}>
            {(['matches', 'table'] as const).map((m) => (
              <Tap
                key={m}
                onPress={() => setMode(m)}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === m }}
                style={[s.segItem, mode === m && { backgroundColor: t.elevated }]}
              >
                <T variant="small" color={t.text} style={{ fontFamily: font.semibold }}>
                  {m === 'matches' ? 'Calendario' : 'Tablas'}
                </T>
              </Tap>
            ))}
          </View>
        }
      />
      {mode === 'matches' ? <Calendar /> : <Tables />}
    </View>
  );
}

function Calendar() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(PAST);
  const [filter, setFilter] = useState<Filter>('all');
  const [league, setLeague] = useState<number | null>(null);
  const pager = useRef<FlatList<Date>>(null);
  const strip = useRef<ScrollViewInstance>(null);

  const go = useCallback((i: number) => {
    setIndex(i);
    pager.current?.scrollToIndex({ index: i, animated: true });
  }, []);
  useEffect(() => {
    strip.current?.scrollTo({ x: Math.max(0, index * 76 - width / 2 + 38), animated: true });
  }, [index, width]);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        ref={strip}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.days}
        style={{ flexGrow: 0, borderColor: t.border, borderBottomWidth: StyleSheet.hairlineWidth }}
      >
        {DAYS.map((d, i) => {
          const on = i === index;
          return (
            <Tap
              key={i}
              onPress={() => go(i)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[s.day, on && { backgroundColor: t.primary }]}
            >
              <T
                variant="small"
                color={on ? t.onPrimary : t.muted}
                style={{ fontFamily: font.semibold, textTransform: 'capitalize' }}
              >
                {dayLabel(d)}
              </T>
              <T variant="small" color={on ? t.onPrimary : t.muted}>
                {d.toLocaleDateString('es', { day: 'numeric', month: 'short' })}
              </T>
            </Tap>
          );
        })}
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.filters}
        style={{ flexGrow: 0 }}
      >
        <Chip label="Todos" active={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip label="● En vivo" active={filter === 'live'} onPress={() => setFilter('live')} />
        <Chip label="★ Favoritos" active={filter === 'fav'} onPress={() => setFilter('fav')} />
        {league !== null && <Chip label="Quitar liga ✕" active onPress={() => setLeague(null)} />}
      </ScrollView>
      <FlatList
        ref={pager}
        data={DAYS}
        horizontal
        pagingEnabled
        initialScrollIndex={PAST}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        keyExtractor={(d) => dayKey(d)}
        showsHorizontalScrollIndicator={false}
        windowSize={3}
        initialNumToRender={1}
        maxToRenderPerBatch={1}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item, index: i }) => (
          <View style={{ width }}>
            <DayFixtures day={item} active={i === index} filter={filter} league={league} onLeague={setLeague} />
          </View>
        )}
      />
    </View>
  );
}

function DayFixtures({
  day,
  active,
  filter,
  league,
  onLeague,
}: {
  day: Date;
  active: boolean;
  filter: Filter;
  league: number | null;
  onLeague: (id: number) => void;
}) {
  const t = useTheme();
  const { isFavorite } = useFavorites();
  const key = dayKey(day);
  const isToday = key === dayKey(new Date());
  const q = useQuery({
    queryKey: ['fixtures', 'day', key],
    queryFn: () => api.fixtures({ view: 'calendar', date: key, limit: 100 }),
    // Solo el día de hoy se refresca solo, y como mucho cada minuto (igual que la web).
    refetchInterval: active && isToday ? 60_000 : false,
    staleTime: isToday ? 30_000 : 10 * 60_000,
  });
  const sections = useMemo(() => {
    // Filtro también en el teléfono: un servidor sin el parámetro date devolvería otros días.
    let list = (q.data?.fixtures ?? []).filter((f) => dayKey(new Date(f.kickoff_at)) === key);
    if (filter === 'live') list = list.filter((f) => matchState(f) === 'live');
    if (filter === 'fav') list = list.filter((f) => isFavorite(f.home_team_name) || isFavorite(f.away_team_name));
    if (league !== null) list = list.filter((f) => f.league_id === league);
    const groups = new Map<number, { title: Fixture; data: Fixture[] }>();
    for (const f of list) {
      if (!groups.has(f.league_id)) groups.set(f.league_id, { title: f, data: [] });
      groups.get(f.league_id)!.data.push(f);
    }
    return [...groups.values()];
  }, [q.data, filter, league, isFavorite, key]);
  const [refreshing, setRefreshing] = useState(false);

  if (q.isPending) return <ListSkeleton rows={8} />;
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  return (
    <SectionList
      sections={sections}
      keyExtractor={(f) => String(f.fixture_id)}
      stickySectionHeadersEnabled
      renderSectionHeader={({ section }) => (
        <Tap onPress={() => onLeague(section.title.league_id)} accessibilityHint="Mostrar solo esta liga">
          <LeagueHeader
            name={section.title.league_name}
            logo={section.title.league_logo}
            country={section.title.country}
          />
        </Tap>
      )}
      renderItem={({ item }) => <MatchRow f={item} />}
      initialNumToRender={12}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={t.primary}
          colors={[t.primary]}
          onRefresh={async () => {
            setRefreshing(true);
            await q.refetch();
            setRefreshing(false);
          }}
        />
      }
      ListEmptyComponent={
        <EmptyState
          title={
            filter === 'fav'
              ? 'Ningún favorito juega este día'
              : filter === 'live'
                ? 'No hay partidos en vivo ahora'
                : 'No hay partidos este día'
          }
          body={
            filter === 'fav'
              ? 'Marca equipos con ★ en el detalle de un partido o en Perfil.'
              : 'Desliza para ver otros días.'
          }
        />
      }
      ListFooterComponent={
        q.data ? (
          <T variant="small" style={{ textAlign: 'center', padding: space.lg }}>
            Actualizado {ago(q.data.updatedAt)} · hora local de tu teléfono
          </T>
        ) : undefined
      }
    />
  );
}

function Tables() {
  const q = useQuery({ queryKey: ['standings'], queryFn: () => api.standings(), staleTime: 10 * 60_000 });
  const [sel, setSel] = useState(0);
  if (q.isPending) return <ListSkeleton rows={10} />;
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const list = q.data?.standings ?? [];
  if (!list.length) return <EmptyState title="No hay tablas disponibles" />;
  const st = list[Math.min(sel, list.length - 1)];
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.filters}
        style={{ flexGrow: 0 }}
      >
        {list.map((x, i) => (
          <Chip key={x.league_id} label={x.league_name} active={i === sel} onPress={() => setSel(i)} />
        ))}
      </ScrollView>
      <StandingsTable st={st} />
    </View>
  );
}

const COLS = [
  ['PJ', 'played'],
  ['G', 'win'],
  ['E', 'draw'],
  ['P', 'lose'],
  ['GF', 'gf'],
  ['GC', 'ga'],
  ['DG', 'gd'],
  ['PTS', 'points'],
] as const;

function StandingsTable({ st }: { st: Standings }) {
  const t = useTheme();
  const { isFavorite, toggle } = useFavorites();
  const groups = useMemo(() => {
    const m = new Map<string, Standings['rows']>();
    for (const r of st.rows) {
      const g = r.group ?? '';
      if (!m.has(g)) m.set(g, []);
      m.get(g)!.push(r);
    }
    return [...m.entries()];
  }, [st]);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }}>
      {groups.map(([g, rows]) => (
        <View key={g} style={{ marginTop: space.md }}>
          {g ? (
            <T variant="label" style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>
              {g}
            </T>
          ) : null}
          <View style={{ flexDirection: 'row' }}>
            {/* Columna fija con el equipo; las cifras se desplazan en horizontal en pantallas pequeñas. */}
            <View style={{ width: 172 }}>
              <View style={[s.th, { borderColor: t.border }]}>
                <T variant="label">Equipo</T>
              </View>
              {rows.map((r) => (
                <Tap
                  key={r.team}
                  onPress={() => toggle(r.team)}
                  accessibilityLabel={`${r.rank}. ${r.team}${isFavorite(r.team) ? ', favorito' : ''}`}
                  accessibilityHint="Marcar o quitar de favoritos"
                  style={[s.td, s.teamCell, { borderColor: t.border }]}
                >
                  <T variant="small" style={{ width: 20, textAlign: 'right' }}>
                    {r.rank}
                  </T>
                  <Crest uri={r.logo} size={18} />
                  <T numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>
                    {r.team}
                  </T>
                  {isFavorite(r.team) && <T style={{ color: t.accent }}>★</T>}
                </Tap>
              ))}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View>
                <View style={[s.th, { flexDirection: 'row', borderColor: t.border }]}>
                  {COLS.map(([l]) => (
                    <T key={l} variant="label" style={s.num}>
                      {l}
                    </T>
                  ))}
                </View>
                {rows.map((r) => (
                  <View key={r.team} style={[s.td, { flexDirection: 'row', borderColor: t.border }]}>
                    {COLS.map(([l, k]) => (
                      <T
                        key={l}
                        style={[s.num, { fontSize: 14, fontFamily: k === 'points' ? font.bold : font.regular }]}
                      >
                        {r[k]}
                      </T>
                    ))}
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      ))}
      <T variant="small" style={{ textAlign: 'center', padding: space.lg }}>
        Temporada {st.season ?? '—'} · actualizado {ago(st.updated_at)} · toca un equipo para seguirlo
      </T>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  segment: { flexDirection: 'row', borderRadius: radius.pill, padding: 3 },
  segItem: { paddingHorizontal: 12, minHeight: 34, justifyContent: 'center', borderRadius: radius.pill },
  days: { paddingHorizontal: space.sm, paddingVertical: space.sm, gap: 4 },
  day: { width: 72, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  filters: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm },
  th: {
    height: 36,
    justifyContent: 'center',
    paddingHorizontal: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  td: { height: 44, alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  teamCell: { flexDirection: 'row', gap: 6, paddingLeft: space.sm, paddingRight: 4 },
  num: { width: 40, textAlign: 'center' },
});
