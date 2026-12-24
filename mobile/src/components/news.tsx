// Tarjetas de noticia: destacada (grande) y compacta.
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Article } from '@/lib/api';
import { ago, categoryName } from '@/lib/format';
import { radius, space, useTheme } from '@/lib/theme';
import { T, Tap } from './ui';

const open = (a: Article) => router.push({ pathname: '/noticia/[slug]', params: { slug: a.slug } });

export const NewsHero = memo(function NewsHero({ a }: { a: Article }) {
  const t = useTheme();
  return (
    <Tap
      onPress={() => open(a)}
      accessibilityRole="link"
      accessibilityLabel={a.title}
      style={{ marginHorizontal: space.lg }}
    >
      <Image
        source={a.image_url ? { uri: a.image_url } : undefined}
        style={[s.hero, { backgroundColor: t.chip }]}
        contentFit="cover"
        transition={200}
      />
      <View style={{ paddingTop: space.md, gap: 4 }}>
        <T variant="label" color={t.primary}>
          {categoryName(a.category)}
        </T>
        <T variant="display" style={{ fontSize: 30, lineHeight: 32 }} numberOfLines={3}>
          {a.title}
        </T>
        <T variant="small">{ago(a.published_at)}</T>
      </View>
    </Tap>
  );
});

export const NewsRow = memo(function NewsRow({ a }: { a: Article }) {
  const t = useTheme();
  return (
    <Tap
      onPress={() => open(a)}
      accessibilityRole="link"
      accessibilityLabel={a.title}
      style={[s.row, { borderColor: t.border }]}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <T variant="label" color={t.primary} style={{ fontSize: 11 }}>
          {categoryName(a.category)}
          {a.is_live ? '  · EN VIVO' : ''}
        </T>
        <T variant="title" numberOfLines={3} style={{ fontSize: 15.5 }}>
          {a.title}
        </T>
        <T variant="small">{ago(a.published_at)}</T>
      </View>
      {a.image_url && (
        <Image
          source={{ uri: a.image_url }}
          style={[s.thumb, { backgroundColor: t.chip }]}
          contentFit="cover"
          transition={150}
        />
      )}
    </Tap>
  );
});

const s = StyleSheet.create({
  hero: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.lg },
  row: {
    flexDirection: 'row',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  thumb: { width: 96, height: 72, borderRadius: radius.sm },
});
