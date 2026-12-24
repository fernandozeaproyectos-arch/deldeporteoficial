// Equipos favoritos guardados en el teléfono: no hace falta registrarse.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

const KEY = 'deldeporte.favorites.v1';
export const normalizeTeam = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

type Ctx = { teams: string[]; ready: boolean; isFavorite: (name: string) => boolean; toggle: (name: string) => void };
const FavoritesContext = createContext<Ctx>({ teams: [], ready: false, isFavorite: () => false, toggle: () => {} });

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [teams, setTeams] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        const list = raw ? JSON.parse(raw) : [];
        if (Array.isArray(list)) setTeams(list.filter((x) => typeof x === 'string'));
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  const toggle = useCallback((name: string) => {
    setTeams((prev) => {
      const k = normalizeTeam(name);
      const next = prev.some((t) => normalizeTeam(t) === k)
        ? prev.filter((t) => normalizeTeam(t) !== k)
        : [...prev, name];
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);
  const value = useMemo(() => {
    const set = new Set(teams.map(normalizeTeam));
    return { teams, ready, toggle, isFavorite: (n: string) => set.has(normalizeTeam(n)) };
  }, [teams, ready, toggle]);
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export const useFavorites = () => useContext(FavoritesContext);
