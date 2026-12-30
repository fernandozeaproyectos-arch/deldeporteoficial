// Sesión de corresponsales y administración (Supabase, clave pública de la web).
// Solo hace falta para emitir directos; el resto de la app funciona sin cuenta.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

const URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://fndtbjkftzrdeubxsean.supabase.co';
// Clave publicable: es la misma que usa la web en el navegador, no es secreta.
const KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY || 'sb_publishable_qx1VoJitzj5JBu2xOiTtzQ_uOHyEtpC';

export const supabase = createClient(URL, KEY, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

AppState.addEventListener('change', (s) => {
  if (s === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

type Auth = { session: Session | null; ready: boolean };
const Ctx = createContext<Auth>({ session: null, ready: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Auth>({ session: null, ready: false });
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setState({ session: data.session, ready: true }));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setState({ session, ready: true }));
    return () => data.subscription.unsubscribe();
  }, []);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(/invalid/i.test(error.message) ? 'Correo o contraseña incorrectos.' : error.message);
}

export const signOut = () => supabase.auth.signOut();
