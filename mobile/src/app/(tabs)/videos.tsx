// Feed vertical de videos: EL KELBYS desde Madrid, corresponsales y videos de la redacción.
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as WebBrowser from 'expo-web-browser';
import { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { Chip, EmptyState, ErrorState, ListSkeleton, T, Tap } from '@/components/ui';
import { api, SITE } from '@/lib/api';
import { ago } from '@/lib/format';
import { videoSource, type VideoSource } from '@/lib/video';
import { font, HIT, radius, space, useTheme } from '@/lib/theme';

type Item = {
  id: string;
  title: string;
  by: string;
  at: string;
  thumb: string | null;
  src: VideoSource;
  slug: string;
  live: boolean;
};
type Tab = 'madrid' | 'corresponsales' | 'redaccion';

export default function Videos() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { start } = useLocalSearchParams<{ start?: string }>();
  const [chosen, setTab] = useState<Tab | null>(null);
  const corr = useQuery({ queryKey: ['correspondents'], queryFn: api.correspondents, staleTime: 5 * 60_000 });
  const news = useQuery({
    queryKey: ['articles', 'video'],
    queryFn: () => api.articles({ type: 'video', limit: 40 }),
    enabled: chosen === 'redaccion',
  });

  const startBureau = start ? corr.data?.stories.find((s) => s.id === start)?.bureau : undefined;
  const people = useMemo(() => new Map((corr.data?.people ?? []).map((p) => [p.slug, p])), [corr.data]);
  const kelbys = useMemo(() => corr.data?.people.find((p) => /kelbys/i.test(p.name + ' ' + p.slug))?.slug, [corr.data]);
  // Si se abre un video concreto desde Inicio, se elige la pestaña que lo contiene.
  const tab: Tab = chosen ?? (startBureau && startBureau !== kelbys ? 'corresponsales' : 'madrid');
  const items = useMemo<Item[]>(() => {
    if (tab === 'redaccion')
      return (news.data?.articles ?? []).flatMap((a) => {
        const src = videoSource(a.video_url);
        return src
          ? [
              {
                id: a.id,
                title: a.title,
                by: a.author ?? 'DelDeporte',
                at: a.published_at,
                thumb: a.image_url,
                src,
                slug: a.slug,
                live: !!a.is_live,
              },
            ]
          : [];
      });
    return (corr.data?.stories ?? [])
      .filter((s) => tab === 'corresponsales' || s.bureau === kelbys)
      .flatMap((s) => {
        const src = videoSource(s.video_url);
        return src
          ? [
              {
                id: s.id,
                title: s.title,
                by: people.get(s.bureau)?.name ?? s.signature,
                at: s.published_at,
                thumb: s.image_url,
                src,
                slug: s.slug,
                live: s.stream === 'En vivo',
              },
            ]
          : [];
      });
  }, [tab, corr.data, news.data, kelbys, people]);

  const q = tab === 'redaccion' ? news : corr;
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, backgroundColor: '#000', paddingTop: insets.top + space.sm }}
        contentContainerStyle={s.tabs}
      >
        <Chip label="Desde Madrid con EL KELBYS" active={tab === 'madrid'} onPress={() => setTab('madrid')} />
        <Chip label="Corresponsales" active={tab === 'corresponsales'} onPress={() => setTab('corresponsales')} />
        <Chip label="Redacción" active={tab === 'redaccion'} onPress={() => setTab('redaccion')} />
      </ScrollView>
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        {q.isPending ? (
          <ListSkeleton rows={2} card />
        ) : q.isError && !q.data ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !items.length ? (
          <EmptyState
            title="Todavía no hay videos aquí"
            body="Los videos publicados por la redacción y los corresponsales aparecerán en este feed."
          />
        ) : (
          <Feed key={tab} items={items} startId={start} />
        )}
      </View>
    </View>
  );
}

function Feed({ items, startId }: { items: Item[]; startId?: string }) {
  const [h, setH] = useState(0);
  const initial = Math.max(
    0,
    items.findIndex((i) => i.id === startId),
  );
  const [active, setActive] = useState(initial);
  const [playing, setPlaying] = useState<string | null>(null);
  const onView = useCallback(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    const first = viewableItems[0];
    if (first?.index != null) {
      setActive(first.index);
      setPlaying(null); // al cambiar de video se detiene el reproductor anterior
    }
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      {h > 0 && (
        <FlatList
          data={items}
          keyExtractor={(i) => i.id}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          initialScrollIndex={initial}
          getItemLayout={(_, i) => ({ length: h, offset: h * i, index: i })}
          onViewableItemsChanged={onView}
          viewabilityConfig={{ itemVisiblePercentThreshold: 70 }}
          windowSize={3}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          renderItem={({ item, index }) => (
            <Slide
              item={item}
              height={h}
              active={index === active}
              play={playing === item.id}
              onPlay={() => setPlaying(item.id)}
            />
          )}
        />
      )}
    </View>
  );
}

const Slide = memo(function Slide({
  item,
  height,
  active,
  play,
  onPlay,
}: {
  item: Item;
  height: number;
  active: boolean;
  play: boolean;
  onPlay: () => void;
}) {
  const src = item.src;
  return (
    <View style={{ height, backgroundColor: '#000', justifyContent: 'center' }}>
      {src.kind === 'file' && active ? (
        <FilePlayer uri={src.uri} />
      ) : src.kind === 'embed' && play && active ? (
        <WebView
          source={{ uri: src.uri, headers: { Referer: SITE + '/' } }}
          style={{ flex: 1, backgroundColor: '#000' }}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          allowsFullscreenVideo
          originWhitelist={['https://*']}
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={(r) => r.url.startsWith('https://')}
        />
      ) : (
        <Tap
          onPress={() => (src.kind === 'external' ? WebBrowser.openBrowserAsync(src.page) : onPlay())}
          accessibilityRole="button"
          accessibilityLabel={`Reproducir: ${item.title}`}
          style={StyleSheet.absoluteFill}
        >
          {item.thumb && (
            <Image source={{ uri: item.thumb }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
          )}
          <View style={s.playWrap}>
            <View style={s.play}>
              <T style={{ fontSize: 30, color: '#fff' }}>▶</T>
            </View>
            {src.kind !== 'file' && (
              <T variant="small" color="#fff">
                {src.kind === 'external' ? `Abrir en ${src.name}` : `Reproductor oficial de ${src.name}`}
              </T>
            )}
          </View>
        </Tap>
      )}
      <View style={s.caption} pointerEvents="box-none">
        {item.live && (
          <View style={s.live}>
            <T variant="label" color="#fff">
              EN VIVO
            </T>
          </View>
        )}
        <T variant="title" color="#fff" numberOfLines={3}>
          {item.title}
        </T>
        <T variant="small" color="#E2E8F0">
          {item.by} · {ago(item.at)}
        </T>
        {src.kind !== 'file' && (
          <Tap onPress={() => WebBrowser.openBrowserAsync(src.page)} accessibilityRole="link" style={s.link}>
            <T variant="small" color="#fff" style={{ fontFamily: font.semibold }}>
              Ver en {src.name} ↗
            </T>
          </Tap>
        )}
      </View>
    </View>
  );
});

function FilePlayer({ uri }: { uri: string }) {
  // Controles nativos del sistema (reproducir, volumen, pantalla completa).
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.play();
  });
  return (
    <VideoView player={player} style={{ flex: 1 }} contentFit="contain" nativeControls allowsPictureInPicture={false} />
  );
}

const s = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.sm },
  playWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  play: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(2,161,68,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 4,
  },
  caption: {
    position: 'absolute',
    left: 0,
    right: 64,
    bottom: 0,
    padding: space.lg,
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  live: {
    alignSelf: 'flex-start',
    backgroundColor: '#E5383B',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  link: { alignSelf: 'flex-start', minHeight: HIT, justifyContent: 'center' },
});
