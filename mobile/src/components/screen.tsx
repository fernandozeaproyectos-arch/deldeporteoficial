// Cabecera de pestaña con logotipo y zona segura superior.
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space, useTheme } from '@/lib/theme';
import { T } from './ui';

export function TabHeader({ title, right }: { title?: string; right?: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.wrap, { paddingTop: insets.top + space.sm, backgroundColor: t.bg, borderColor: t.border }]}>
      {title ? (
        <T variant="display" accessibilityRole="header">
          {title}
        </T>
      ) : (
        <Image
          source={
            t.scheme === 'dark' ? require('@/assets/images/logo-white.png') : require('@/assets/images/logo.webp')
          }
          style={{ width: 152, height: 38 }}
          contentFit="contain"
          accessibilityLabel="DelDeporte"
        />
      )}
      {right}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
