import { BebasNeue_400Regular } from '@expo-google-fonts/bebas-neue';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { OfflineBanner } from '@/components/ui';
import { AuthProvider } from '@/lib/auth';
import { FavoritesProvider } from '@/lib/favorites';
import { persister, queryClient } from '@/lib/query';
import { font, useTheme } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const scheme = useColorScheme();
  const t = useTheme();
  const [loaded, error] = useFonts({
    BebasNeue_400Regular,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);
  if (!loaded && !error) return null;

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 24 * 3600_000 }}>
      <AuthProvider>
        <FavoritesProvider>
          <ThemeProvider
            value={{
              ...base,
              colors: {
                ...base.colors,
                primary: t.primary,
                background: t.bg,
                card: t.bg,
                text: t.text,
                border: t.border,
              },
            }}
          >
            <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
            <OfflineBanner />
            <Stack
              screenOptions={{
                headerTintColor: t.primary,
                headerTitleStyle: { fontFamily: font.semibold, color: t.text },
                headerBackButtonDisplayMode: 'minimal',
                contentStyle: { backgroundColor: t.bg },
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="noticia/[slug]" options={{ title: 'Noticia' }} />
              <Stack.Screen name="partido/[id]" options={{ title: 'Partido' }} />
              <Stack.Screen name="entrar" options={{ title: 'Entrar' }} />
              <Stack.Screen name="directo" options={{ headerShown: false }} />
            </Stack>
          </ThemeProvider>
        </FavoritesProvider>
      </AuthProvider>
    </PersistQueryClientProvider>
  );
}
