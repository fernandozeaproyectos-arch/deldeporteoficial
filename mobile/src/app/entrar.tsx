// Inicio de sesión para corresponsales (solo para emitir directos).
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';

import { T, Tap } from '@/components/ui';
import { signIn } from '@/lib/auth';
import { font, HIT, radius, space, useTheme } from '@/lib/theme';

export default function Entrar() {
  const t = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await signIn(email, password);
      router.replace('/directo');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo iniciar sesión.');
    } finally {
      setBusy(false);
    }
  };
  const input = [s.input, { borderColor: t.border, color: t.text, backgroundColor: t.card, fontFamily: font.regular }];
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: t.bg }}
    >
      <View style={{ padding: space.xl, gap: space.md }}>
        <T variant="display">Corresponsales</T>
        <T variant="small">Entra con tu usuario de deldeporte.com para emitir en directo.</T>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="Correo"
          placeholderTextColor={t.muted}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          accessibilityLabel="Correo"
          style={input}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Contraseña"
          placeholderTextColor={t.muted}
          secureTextEntry
          autoComplete="password"
          accessibilityLabel="Contraseña"
          onSubmitEditing={submit}
          style={input}
        />
        {!!error && <T color={t.live}>{error}</T>}
        <Tap
          onPress={submit}
          disabled={busy || !email || !password}
          accessibilityRole="button"
          style={[s.button, { backgroundColor: t.primary, opacity: busy || !email || !password ? 0.5 : 1 }]}
        >
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <T color="#fff" style={{ fontFamily: font.bold }}>
              Entrar
            </T>
          )}
        </Tap>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  input: { minHeight: HIT, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, fontSize: 16 },
  button: { minHeight: HIT, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
