// Mi directo: cámara vertical, un botón para emitir a Restream y el chat debajo.
import { ApiVideoLiveStreamView, type ApiVideoLiveStreamMethods } from '@api.video/react-native-livestream';
import { useQuery } from '@tanstack/react-query';
import { useKeepAwake } from 'expo-keep-awake';
import { router, Stack } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { T, Tap } from '@/components/ui';
import { signOut, useAuth } from '@/lib/auth';
import { checkLive, getIngest } from '@/lib/live';
import { brand, font, radius, space } from '@/lib/theme';

type Status = 'idle' | 'connecting' | 'live';

export default function Directo() {
  useKeepAwake();
  const insets = useSafeAreaInsets();
  const { session, ready } = useAuth();
  const ref = useRef<ApiVideoLiveStreamMethods>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [camera, setCamera] = useState<'front' | 'back'>('back');
  const [muted, setMuted] = useState(false);
  const [since, setSince] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const ingest = useQuery({
    queryKey: ['ingest', session?.user.id],
    queryFn: () => getIngest(),
    enabled: !!session,
    retry: false,
    gcTime: 0,
    staleTime: 0,
  });

  useEffect(() => {
    if (ready && !session) router.replace('/entrar');
  }, [ready, session]);

  // Reloj y aviso a la web para que publique el directo con su chat.
  useEffect(() => {
    if (status !== 'live') return;
    const clock = setInterval(() => setNow(Date.now()), 1000);
    const first = setTimeout(() => checkLive().catch(() => {}), 15000);
    const again = setInterval(() => checkLive().catch(() => {}), 60000);
    return () => {
      clearInterval(clock);
      clearTimeout(first);
      clearInterval(again);
    };
  }, [status]);

  const start = async () => {
    const d = ingest.data ?? (await ingest.refetch()).data;
    if (!d?.streamKey) {
      Alert.alert(
        'No se puede emitir',
        ingest.error instanceof Error
          ? ingest.error.message
          : 'Conecta tu cuenta de Restream en deldeporte.com/mi-directo.',
      );
      return;
    }
    setStatus('connecting');
    try {
      await ref.current?.startStreaming(d.streamKey, d.rtmpUrl);
    } catch (e) {
      setStatus('idle');
      Alert.alert('No se pudo conectar', e instanceof Error ? e.message : 'Inténtalo de nuevo.');
    }
  };
  const stop = () => {
    ref.current?.stopStreaming();
    setStatus('idle');
    setSince(null);
  };

  const secs = since ? Math.max(0, Math.floor((now - since) / 1000)) : 0;
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const chat = ingest.data?.chats?.[0]?.url;

  if (!ready || !session) return <View style={{ flex: 1, backgroundColor: '#000' }} />;
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ flex: 3 }}>
        <ApiVideoLiveStreamView
          ref={ref}
          style={StyleSheet.absoluteFill}
          camera={camera}
          enablePinchedZoom
          isMuted={muted}
          video={{ fps: 30, resolution: { width: 720, height: 1280 }, bitrate: 2_500_000, gopDuration: 2 }}
          audio={{ bitrate: 128000, sampleRate: 44100, isStereo: true }}
          onConnectionSuccess={() => {
            const t0 = Date.now();
            setStatus('live');
            setSince(t0);
            setNow(t0);
          }}
          onConnectionFailed={(e) => {
            setStatus('idle');
            setSince(null);
            Alert.alert('Se cortó la conexión', String(e ?? 'Revisa tu internet e inténtalo de nuevo.'));
          }}
          onDisconnect={() => {
            setStatus('idle');
            setSince(null);
          }}
        />
        <View style={[s.top, { paddingTop: insets.top + space.sm }]}>
          <Tap
            onPress={() =>
              status === 'idle' ? router.back() : Alert.alert('Estás en directo', 'Termina el directo antes de salir.')
            }
            style={s.pill}
            accessibilityLabel="Cerrar"
          >
            <T color="#fff">✕</T>
          </Tap>
          {status === 'live' ? (
            <View style={[s.pill, { backgroundColor: brand.live }]}>
              <T color="#fff" style={{ fontFamily: font.bold }}>
                ● EN VIVO {clock}
              </T>
            </View>
          ) : (
            <View style={s.pill}>
              <T color="#fff" numberOfLines={1}>
                {ingest.data?.nombre ?? 'Mi directo'}
              </T>
            </View>
          )}
          <Tap
            onPress={() => setCamera((c) => (c === 'back' ? 'front' : 'back'))}
            style={s.pill}
            accessibilityLabel="Cambiar cámara"
          >
            <T color="#fff">⟲</T>
          </Tap>
        </View>
        <View style={s.bottom}>
          <Tap
            onPress={() => setMuted((m) => !m)}
            style={s.pill}
            accessibilityLabel={muted ? 'Activar micrófono' : 'Silenciar'}
          >
            <T color="#fff">{muted ? '🔇' : '🎙️'}</T>
          </Tap>
          <Tap
            onPress={status === 'idle' ? start : stop}
            disabled={status === 'connecting' || ingest.isPending}
            accessibilityRole="button"
            style={[s.main, { backgroundColor: status === 'idle' ? brand.live : '#fff' }]}
          >
            {status === 'connecting' || ingest.isPending ? (
              <ActivityIndicator color={status === 'idle' ? '#fff' : brand.live} />
            ) : (
              <T color={status === 'idle' ? '#fff' : brand.live} style={{ fontFamily: font.bold, fontSize: 16 }}>
                {status === 'idle' ? 'INICIAR DIRECTO' : 'TERMINAR'}
              </T>
            )}
          </Tap>
          <View style={{ width: 44 }} />
        </View>
      </View>
      <View style={{ flex: 2, backgroundColor: '#111', paddingBottom: insets.bottom }}>
        <View style={s.chatHead}>
          <T color="#fff" style={{ fontFamily: font.semibold }}>
            Chat en vivo
          </T>
          {!!ingest.data?.pagina && (
            <Tap onPress={() => WebBrowser.openBrowserAsync(ingest.data!.pagina)}>
              <T color="#9AA7B8" variant="small">
                Ver en la web ↗
              </T>
            </Tap>
          )}
        </View>
        {ingest.isError ? (
          <View style={s.center}>
            <T color="#fff" style={{ textAlign: 'center' }}>
              {(ingest.error as Error).message}
            </T>
            <Tap onPress={() => signOut()} style={{ marginTop: space.md }}>
              <T color="#9AA7B8" variant="small">
                Cerrar sesión
              </T>
            </Tap>
          </View>
        ) : chat ? (
          <WebView source={{ uri: chat }} style={{ flex: 1, backgroundColor: '#111' }} />
        ) : (
          <View style={s.center}>
            <T color="#9AA7B8" style={{ textAlign: 'center' }}>
              Los comentarios de YouTube y TikTok aparecerán aquí.
            </T>
          </View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  top: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: space.md,
    gap: space.sm,
  },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
  },
  pill: {
    minHeight: 40,
    minWidth: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 1,
  },
  main: {
    minHeight: 56,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#333',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.lg },
});
