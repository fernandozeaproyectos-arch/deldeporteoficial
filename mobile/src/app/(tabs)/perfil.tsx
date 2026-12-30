// Perfil sin registro: equipos favoritos, preferencias de avisos y datos de la app.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';

import { TabHeader } from '@/components/screen';
import { Card, Crest, SectionTitle, T, Tap } from '@/components/ui';
import { api, SITE } from '@/lib/api';
import { signOut, useAuth } from '@/lib/auth';
import { normalizeTeam, useFavorites } from '@/lib/favorites';
import { FLAGS } from '@/lib/flags';
import { font, HIT, radius, space, useTheme } from '@/lib/theme';

const PREFS_KEY = 'deldeporte.notify.v1';
const PREFS = [
  ['goals', 'Goles de mis equipos'],
  ['kickoff', 'Inicio de partido'],
  ['news', 'Noticias importantes'],
  ['live', 'Coberturas LIVE de corresponsales'],
] as const;

export default function Perfil() {
  const t = useTheme();
  const { teams, toggle, isFavorite } = useFavorites();
  const { session } = useAuth();
  const [search, setSearch] = useState('');
  const standings = useQuery({ queryKey: ['standings'], queryFn: () => api.standings(), staleTime: 10 * 60_000 });
  const catalog = useMemo(() => {
    const m = new Map<string, { name: string; logo: string | null; league: string }>();
    for (const st of standings.data?.standings ?? [])
      for (const r of st.rows)
        if (!m.has(normalizeTeam(r.team)))
          m.set(normalizeTeam(r.team), { name: r.team, logo: r.logo, league: st.league_name });
    return [...m.values()];
  }, [standings.data]);
  const results = useMemo(() => {
    const k = normalizeTeam(search);
    return k.length < 2 ? [] : catalog.filter((x) => normalizeTeam(x.name).includes(k)).slice(0, 8);
  }, [catalog, search]);
  const logoOf = (n: string) => catalog.find((c) => normalizeTeam(c.name) === normalizeTeam(n))?.logo ?? null;

  const [prefs, setPrefs] = useState<Record<string, boolean>>({});
  useEffect(() => {
    AsyncStorage.getItem(PREFS_KEY)
      .then((r) => r && setPrefs(JSON.parse(r)))
      .catch(() => {});
  }, []);
  const setPref = (k: string, v: boolean) => {
    const next = { ...prefs, [k]: v };
    setPrefs(next);
    AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next)).catch(() => {});
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <TabHeader title="Perfil" />
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled">
        <SectionTitle title="Mis equipos" />
        <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Busca un equipo para seguirlo"
            placeholderTextColor={t.muted}
            accessibilityLabel="Buscar equipo"
            autoCorrect={false}
            style={[
              s.input,
              { borderColor: t.border, color: t.text, backgroundColor: t.card, fontFamily: font.regular },
            ]}
          />
          {results.map((r) => (
            <Tap
              key={r.name}
              onPress={() => toggle(r.name)}
              style={[s.row, { borderColor: t.border }]}
              accessibilityRole="button"
              accessibilityLabel={`${isFavorite(r.name) ? 'Dejar de seguir' : 'Seguir'} a ${r.name}`}
            >
              <Crest uri={r.logo} size={22} />
              <View style={{ flex: 1 }}>
                <T>{r.name}</T>
                <T variant="small">{r.league}</T>
              </View>
              <T color={isFavorite(r.name) ? t.accent : t.primary} style={{ fontFamily: font.semibold }}>
                {isFavorite(r.name) ? '★ Siguiendo' : '+ Seguir'}
              </T>
            </Tap>
          ))}
          {teams.length ? (
            <Card>
              {teams.map((n) => (
                <View key={n} style={[s.row, { borderColor: t.border, paddingHorizontal: space.md }]}>
                  <Crest uri={logoOf(n)} size={22} />
                  <T style={{ flex: 1 }}>{n}</T>
                  <Tap
                    onPress={() => toggle(n)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Quitar ${n}`}
                  >
                    <T color={t.live} style={{ fontFamily: font.semibold }}>
                      Quitar
                    </T>
                  </Tap>
                </View>
              ))}
            </Card>
          ) : (
            <T variant="small">Aún no sigues equipos. Se guardan en este teléfono, sin crear cuenta.</T>
          )}
        </View>

        <SectionTitle title="Avisos" />
        <Card style={{ marginHorizontal: space.lg, padding: space.md }}>
          {PREFS.map(([k, label]) => (
            <View key={k} style={[s.row, { borderColor: t.border }]}>
              <T style={{ flex: 1 }}>{label}</T>
              <Switch
                value={!!prefs[k]}
                onValueChange={(v) => setPref(k, v)}
                trackColor={{ true: t.primary }}
                accessibilityLabel={label}
              />
            </View>
          ))}
          {!FLAGS.push && (
            <T variant="small" style={{ paddingTop: space.sm }}>
              Guardamos tus preferencias. Los avisos se activarán cuando DelDeporte habilite las notificaciones; no te
              pediremos permiso hasta entonces.
            </T>
          )}
        </Card>

        <SectionTitle title="Corresponsales" />
        <Card style={{ marginHorizontal: space.lg }}>
          <Tap
            onPress={() => router.push(session ? '/directo' : '/entrar')}
            accessibilityRole="button"
            style={[s.row, { borderColor: t.border, paddingHorizontal: space.md }]}
          >
            <T color={t.live} style={{ fontFamily: font.bold }}>
              ●
            </T>
            <T style={{ flex: 1, fontFamily: font.semibold }}>
              {session ? 'Mi directo' : 'Entrar para emitir en directo'}
            </T>
            <T color={t.muted}>›</T>
          </Tap>
          {session && (
            <Tap onPress={() => signOut()} style={[s.row, { borderColor: t.border, paddingHorizontal: space.md }]}>
              <T variant="small" style={{ flex: 1 }}>
                {session.user.email}
              </T>
              <T color={t.muted} variant="small">
                Cerrar sesión
              </T>
            </Tap>
          )}
        </Card>

        <SectionTitle title="DelDeporte" />
        <Card style={{ marginHorizontal: space.lg }}>
          {[
            ['Política de privacidad', `${SITE}/politica-de-privacidad`],
            ['Términos de servicio', `${SITE}/terminos-de-servicio`],
            ['Corresponsales', `${SITE}/corresponsales`],
            ['Abrir deldeporte.com', SITE],
          ].map(([l, u]) => (
            <Tap
              key={l}
              onPress={() => WebBrowser.openBrowserAsync(u)}
              accessibilityRole="link"
              style={[s.row, { borderColor: t.border, paddingHorizontal: space.md }]}
            >
              <T style={{ flex: 1 }}>{l}</T>
              <T color={t.muted}>↗</T>
            </Tap>
          ))}
        </Card>
        <T variant="small" style={{ textAlign: 'center', padding: space.lg }}>
          DelDeporte {Constants.expoConfig?.version ?? ''} · Gratis · Datos de {SITE.replace('https://', '')}
        </T>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  input: { minHeight: HIT, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, fontSize: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: HIT + 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
