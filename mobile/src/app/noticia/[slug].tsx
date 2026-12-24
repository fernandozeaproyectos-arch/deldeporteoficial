// Detalle de noticia dentro de la app, con enlace a la versión web.
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ScrollView, Share, StyleSheet, View } from 'react-native';

import { ErrorState, ListSkeleton, T, Tap } from '@/components/ui';
import { api } from '@/lib/api';
import { categoryName } from '@/lib/format';
import { htmlBlocks } from '@/lib/html';
import { font, HIT, radius, space, useTheme } from '@/lib/theme';

export default function Noticia() {
  const t = useTheme();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const q = useQuery({ queryKey: ['article', slug], queryFn: () => api.article(slug), enabled: !!slug });
  const a = q.data?.article;
  const blocks = a?.content ? htmlBlocks(a.content) : [];
  if (q.isPending) return <ListSkeleton rows={1} card />;
  if (!a) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }}>
      <Stack.Screen
        options={{
          title: categoryName(a.category),
          headerRight: () => (
            <Tap
              onPress={() => Share.share({ message: `${a.title} ${a.url}`, url: a.url })}
              hitSlop={12}
              accessibilityLabel="Compartir"
            >
              <T color={t.primary} style={{ fontFamily: font.semibold }}>
                Compartir
              </T>
            </Tap>
          ),
        }}
      />
      {a.image_url && (
        <Image
          source={{ uri: a.image_url }}
          style={{ width: '100%', aspectRatio: 16 / 9, backgroundColor: t.chip }}
          contentFit="cover"
          transition={200}
        />
      )}
      <View style={{ padding: space.lg, gap: space.md }}>
        <T variant="display" style={{ fontSize: 34, lineHeight: 36 }} accessibilityRole="header">
          {a.title}
        </T>
        <T variant="small">
          {a.author ? `${a.author} · ` : ''}
          {new Date(a.published_at).toLocaleString('es', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
          {a.image_credit ? ` · Foto: ${a.image_credit}` : ''}
        </T>
        {a.excerpt ? <T style={{ fontFamily: font.semibold, fontSize: 17, lineHeight: 25 }}>{a.excerpt}</T> : null}
        {blocks.map((b, i) =>
          b.type === 'h' ? (
            <T key={i} variant="title" style={{ fontSize: 19, marginTop: space.sm }} accessibilityRole="header">
              {b.text}
            </T>
          ) : b.type === 'quote' ? (
            <View key={i} style={{ borderLeftWidth: 3, borderColor: t.primary, paddingLeft: space.md }}>
              <T style={{ fontStyle: 'italic', fontSize: 17, lineHeight: 26 }}>{b.text}</T>
            </View>
          ) : (
            <T key={i} style={{ fontSize: 17, lineHeight: 27 }}>
              {b.type === 'li' ? '• ' : ''}
              {b.text}
            </T>
          ),
        )}
        <Tap
          onPress={() => WebBrowser.openBrowserAsync(a.url)}
          accessibilityRole="link"
          style={[s.web, { borderColor: t.border }]}
        >
          <T style={{ fontFamily: font.semibold }} color={t.primary}>
            Ver en deldeporte.com
          </T>
        </Tap>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  web: {
    minHeight: HIT,
    borderWidth: 1,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: space.lg,
  },
});
