// Piezas de interfaz compartidas: texto, chips, estados de carga, error y vacío.
import NetInfo from '@react-native-community/netinfo';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from 'react-native';

import { ApiError } from '@/lib/api';
import { font, HIT, radius, space, useTheme } from '@/lib/theme';

export function T({
  style,
  variant = 'body',
  color,
  ...p
}: TextProps & { variant?: 'display' | 'title' | 'body' | 'small' | 'label'; color?: string }) {
  const t = useTheme();
  const v = {
    display: { fontFamily: font.display, fontSize: 34, lineHeight: 36, letterSpacing: 0.5 },
    title: { fontFamily: font.bold, fontSize: 17, lineHeight: 22 },
    body: { fontFamily: font.regular, fontSize: 15, lineHeight: 21 },
    small: { fontFamily: font.medium, fontSize: 12.5, lineHeight: 17 },
    label: {
      fontFamily: font.semibold,
      fontSize: 12,
      lineHeight: 16,
      letterSpacing: 0.6,
      textTransform: 'uppercase' as const,
    },
  }[variant];
  return (
    <Text
      maxFontSizeMultiplier={1.6}
      {...p}
      style={[{ color: color ?? (variant === 'small' ? t.muted : t.text) }, v, style]}
    />
  );
}

/** Pulsable con respuesta háptica ligera y opacidad al tocar. */
export function Tap({
  haptic = true,
  style,
  onPress,
  ...p
}: PressableProps & { haptic?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      {...p}
      onPress={(e) => {
        if (haptic) Haptics.selectionAsync().catch(() => {});
        onPress?.(e);
      }}
      style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}
    />
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  const t = useTheme();
  return (
    <Tap
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={[s.chip, { backgroundColor: active ? t.primary : t.chip, borderColor: active ? t.primary : t.border }]}
    >
      <T variant="small" color={active ? t.onPrimary : t.text} style={{ fontFamily: font.semibold }}>
        {label}
      </T>
    </Tap>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const t = useTheme();
  return (
    <View style={s.section}>
      <T variant="display" style={{ fontSize: 26, lineHeight: 28 }} accessibilityRole="header">
        {title}
      </T>
      {action && (
        <Tap onPress={onAction} hitSlop={12} accessibilityRole="link">
          <T variant="small" color={t.primary} style={{ fontFamily: font.semibold }}>
            {action}
          </T>
        </Tap>
      )}
    </View>
  );
}

export function Crest({ uri, size = 24 }: { uri?: string | null; size?: number }) {
  const t = useTheme();
  if (!uri) return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.chip }} />;
  return (
    <Image
      source={{ uri }}
      style={{ width: size, height: size }}
      contentFit="contain"
      transition={150}
      accessibilityIgnoresInvertColors
    />
  );
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduced)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

/** Bloque de esqueleto que late suavemente (quieto si el usuario reduce el movimiento). */
export function Skeleton({
  h = 16,
  w = '100%',
  r = radius.sm,
  style,
}: {
  h?: number;
  w?: number | `${number}%`;
  r?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const reduced = useReducedMotion();
  const [o] = useState(() => new Animated.Value(0.6));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(o, { toValue: 0.6, duration: 650, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [o, reduced]);
  return (
    <Animated.View style={[{ height: h, width: w, borderRadius: r, backgroundColor: t.skeleton, opacity: o }, style]} />
  );
}

export function ListSkeleton({ rows = 6, card = false }: { rows?: number; card?: boolean }) {
  return (
    <View style={{ padding: space.lg, gap: space.md }} accessibilityLabel="Cargando" accessible>
      {Array.from({ length: rows }, (_, i) =>
        card ? (
          <View key={i} style={{ gap: space.sm }}>
            <Skeleton h={180} r={radius.md} />
            <Skeleton h={18} w="85%" />
            <Skeleton h={14} w="40%" />
          </View>
        ) : (
          <Skeleton key={i} h={56} r={radius.md} />
        ),
      )}
    </View>
  );
}

function Message({
  icon,
  title,
  body,
  action,
  onAction,
}: {
  icon: string;
  title: string;
  body?: string;
  action?: string;
  onAction?: () => void;
}) {
  const t = useTheme();
  return (
    <View style={s.message} accessibilityLiveRegion="polite">
      <T style={{ fontSize: 36 }}>{icon}</T>
      <T variant="title" style={{ textAlign: 'center' }}>
        {title}
      </T>
      {body && (
        <T variant="small" style={{ textAlign: 'center', maxWidth: 320 }}>
          {body}
        </T>
      )}
      {action && (
        <Tap onPress={onAction} style={[s.button, { backgroundColor: t.primary }]} accessibilityRole="button">
          <T color={t.onPrimary} style={{ fontFamily: font.semibold }}>
            {action}
          </T>
        </Tap>
      )}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const offline = error instanceof ApiError && error.offline;
  return (
    <Message
      icon={offline ? '📡' : '⚠️'}
      title={offline ? 'Sin conexión' : 'No pudimos cargar esto'}
      body={
        offline
          ? 'Revisa tu conexión a internet. Te mostraremos lo último guardado en cuanto vuelva.'
          : error instanceof Error
            ? error.message
            : undefined
      }
      action={onRetry ? 'Reintentar' : undefined}
      onAction={onRetry}
    />
  );
}

export function EmptyState({
  title,
  body,
  action,
  onAction,
}: {
  title: string;
  body?: string;
  action?: string;
  onAction?: () => void;
}) {
  return <Message icon="🗒️" title={title} body={body} action={action} onAction={onAction} />;
}

/** Aviso fijo cuando el teléfono pierde la conexión. */
export function OfflineBanner() {
  const t = useTheme();
  const [offline, setOffline] = useState(false);
  useEffect(() => NetInfo.addEventListener((st) => setOffline(st.isConnected === false)), []);
  if (!offline) return null;
  return (
    <View style={[s.offline, { backgroundColor: t.navy }]} accessibilityRole="alert">
      <T variant="small" color="#fff">
        Sin conexión · mostrando lo último cargado
      </T>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: t.card,
          borderRadius: radius.lg,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: t.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function LiveDot() {
  const t = useTheme();
  return (
    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.live }} accessibilityLabel="En vivo" />
  );
}

const s = StyleSheet.create({
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    marginTop: space.xl,
    marginBottom: space.sm,
  },
  message: { alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.xxl, minHeight: 260 },
  button: {
    marginTop: space.md,
    minHeight: HIT,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offline: { paddingVertical: 6, alignItems: 'center' },
});
