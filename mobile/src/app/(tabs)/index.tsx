// Inicio: partidos en juego/destacados, noticias, Analytics y videos de corresponsales.
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { NewsHero, NewsRow } from '@/components/news';
import { TabHeader } from '@/components/screen';
import {
  Card,
  Crest,
  EmptyState,
  ErrorState,
  ListSkeleton,
  LiveDot,
  SectionTitle,
  Skeleton,
  T,
  Tap,
} from '@/components/ui';
import { api, type Fixture } from '@/lib/api';
import { useFavorites } from '@/lib/favorites';
import { matchState, statusLabel } from '@/lib/format';
import { font, radius, space, useTheme } from '@/lib/theme';

export default function Home() {
  const t = useTheme();
  const news = useInfiniteQuery({
    queryKey: ['articles', 'home'],
    queryFn: ({ pageParam }) => api.articles({ page: pageParam, limit: 20 }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.pagination.hasMore ? last.pagination.page + 1 : undefined),
  });
  const live = useQuery({
    queryKey: ['fixtures', 'live'],
    queryFn: () => api.fixtures({ view: 'live' }),
    refetchInterval: 60_000,
  });
  const corr = useQuery({ queryKey: ['correspondents'], queryFn: api.correspondents, staleTime: 5 * 60_000 });
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([news.refetch(), live.refetch(), corr.refetch()]);
    setRefreshing(false);
  }, [news, live, corr]);

  const articles = useMemo(() => news.data?.pages.flatMap((p) => p.articles) ?? [], [news.data]);
  const [hero, ...rest] = articles;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <TabHeader />
      <FlatList
        data={rest}
        keyExtractor={(a) => a.id}
        renderItem={({ item }) => <NewsRow a={item} />}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.primary} colors={[t.primary]} />
        }
        onEndReached={() => news.hasNextPage && !news.isFetchingNextPage && news.fetchNextPage()}
        onEndReachedThreshold={0.6}
        initialNumToRender={6}
        windowSize={7}
        removeClippedSubviews
        ListHeaderComponent={
          <View>
            <MatchStrip fixtures={live.data?.fixtures} loading={live.isPending} />
            <AnalyticsTeaser />
            <MadridStrip data={corr.data} loading={corr.isPending} />
            <SectionTitle title="Últimas noticias" />
            {news.isPending ? (
              <ListSkeleton rows={2} card />
            ) : news.isError && !articles.length ? (
              <ErrorState error={news.error} onRetry={() => news.refetch()} />
            ) : hero ? (
              <View style={{ marginBottom: space.md }}>
                <NewsHero a={hero} />
              </View>
            ) : (
              <EmptyState title="Aún no hay noticias" />
            )}
          </View>
        }
        ListFooterComponent={
          news.isFetchingNextPage ? <ListSkeleton rows={2} /> : <View style={{ height: space.xxl }} />
        }
      />
    </View>
  );
}

function MatchStrip({ fixtures, loading }: { fixtures?: Fixture[]; loading: boolean }) {
  const t = useTheme();
  const { isFavorite } = useFavorites();
  const list = useMemo(() => {
    const rank = (f: Fixture) =>
      (isFavorite(f.home_team_name) || isFavorite(f.away_team_name) ? 0 : 1) * 10 +
      (matchState(f) === 'live' ? 0 : matchState(f) === 'pre' ? 1 : 2);
    return [...(fixtures ?? [])]
      .sort((a, b) => rank(a) - rank(b) || a.kickoff_at.localeCompare(b.kickoff_at))
      .slice(0, 12);
  }, [fixtures, isFavorite]);
  return (
    <View>
      <SectionTitle title="Partidos" action="Ver todos" onAction={() => router.navigate('/partidos')} />
      {loading ? (
        <View style={{ flexDirection: 'row', gap: space.md, paddingHorizontal: space.lg }}>
          <Skeleton h={96} w={168} r={radius.md} />
          <Skeleton h={96} w={168} r={radius.md} />
        </View>
      ) : !list.length ? (
        <T variant="small" style={{ paddingHorizontal: space.lg }}>
          No hay partidos en juego ni en las próximas 24 horas.
        </T>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: space.md, paddingHorizontal: space.lg }}
        >
          {list.map((f) => {
            const st = matchState(f);
            return (
              <Tap
                key={f.fixture_id}
                onPress={() =>
                  router.push({
                    pathname: '/partido/[id]',
                    params: { id: String(f.fixture_id), data: JSON.stringify(f) },
                  })
                }
                accessibilityLabel={`${f.home_team_name} contra ${f.away_team_name}, ${statusLabel(f)}`}
              >
                <Card style={s.mini}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {st === 'live' && <LiveDot />}
                    <T
                      variant="small"
                      color={st === 'live' ? t.live : t.muted}
                      style={{ fontFamily: font.semibold }}
                      numberOfLines={1}
                    >
                      {statusLabel(f)} · {f.league_name}
                    </T>
                  </View>
                  {[
                    [f.home_team_name, f.home_team_logo, f.home_score],
                    [f.away_team_name, f.away_team_logo, f.away_score],
                  ].map(([n, l, g]) => (
                    <View key={String(n)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Crest uri={l as string | null} size={18} />
                      <T numberOfLines={1} style={{ flex: 1 }}>
                        {n}
                      </T>
                      {st !== 'pre' && g != null && <T style={{ fontFamily: font.bold }}>{g}</T>}
                    </View>
                  ))}
                </Card>
              </Tap>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

function AnalyticsTeaser() {
  const t = useTheme();
  return (
    <Tap
      onPress={() => router.navigate('/analytics')}
      accessibilityRole="link"
      style={{ marginHorizontal: space.lg, marginTop: space.xl }}
    >
      <View style={[s.teaser, { backgroundColor: t.navy }]}>
        <View style={{ flex: 1, gap: 4 }}>
          <T variant="label" color="#9FE3B8">
            DelDeporte Analytics
          </T>
          <T variant="display" color="#fff" style={{ fontSize: 26, lineHeight: 28 }}>
            Forma, rachas y comparativas
          </T>
          <T variant="small" color="#D6E2F5">
            Datos reales de 10 ligas. Sin pronósticos inventados.
          </T>
        </View>
        <T style={{ fontSize: 30 }}>📊</T>
      </View>
    </Tap>
  );
}

function MadridStrip({ data, loading }: { data?: Awaited<ReturnType<typeof api.correspondents>>; loading: boolean }) {
  const t = useTheme();
  const stories = useMemo(() => (data?.stories ?? []).filter((s) => s.video_url || s.image_url).slice(0, 10), [data]);
  const kelbys = data?.people.find((p) => /kelbys/i.test(p.name) || /kelbys/i.test(p.slug));
  if (!loading && !stories.length) return null;
  return (
    <View>
      <SectionTitle
        title={kelbys ? 'Desde Madrid con EL KELBYS' : 'Corresponsales'}
        action="Videos"
        onAction={() => router.navigate('/videos')}
      />
      {loading ? (
        <View style={{ flexDirection: 'row', gap: space.md, paddingHorizontal: space.lg }}>
          <Skeleton h={190} w={120} r={radius.md} />
          <Skeleton h={190} w={120} r={radius.md} />
          <Skeleton h={190} w={120} r={radius.md} />
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: space.md, paddingHorizontal: space.lg }}
        >
          {stories.map((st) => (
            <Tap
              key={st.id}
              onPress={() => router.navigate({ pathname: '/videos', params: { start: st.id } })}
              accessibilityLabel={st.title}
            >
              <View style={[s.reel, { backgroundColor: t.chip }]}>
                {st.image_url && (
                  <Image
                    source={{ uri: st.image_url }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    transition={150}
                  />
                )}
                <View style={s.reelShade} />
                <T variant="small" color="#fff" numberOfLines={3} style={{ fontFamily: font.semibold }}>
                  {st.title}
                </T>
              </View>
            </Tap>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  mini: { width: 188, padding: space.md, gap: 8 },
  teaser: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg },
  reel: {
    width: 120,
    height: 200,
    borderRadius: radius.md,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: space.sm,
  },
  reelShade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(2,43,99,0.35)' },
});
