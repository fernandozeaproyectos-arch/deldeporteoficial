// Tokens de marca de DelDeporte: colores del logo y de la web (src/styles.css del portal).
import { useColorScheme } from 'react-native';

export const brand = {
  navy: '#022B63', // azul del logotipo
  green: '#02A144', // verde del logotipo
  greenWeb: '#098926', // --primary del portal
  gold: '#DE9300', // --accent del portal
  live: '#E5383B',
} as const;

export type Theme = {
  scheme: 'light' | 'dark';
  bg: string;
  card: string;
  elevated: string;
  text: string;
  muted: string;
  border: string;
  chip: string;
  primary: string;
  onPrimary: string;
  navy: string;
  accent: string;
  live: string;
  skeleton: string;
};

const light: Theme = {
  scheme: 'light',
  bg: '#FFFFFF',
  card: '#F9FAFC',
  elevated: '#FFFFFF',
  text: '#0E1217',
  muted: '#515751',
  border: '#DCDFDB',
  chip: '#F0F3F0',
  primary: brand.greenWeb,
  onPrimary: '#FFFFFF',
  navy: brand.navy,
  accent: brand.gold,
  live: brand.live,
  skeleton: '#E9ECEA',
};
const dark: Theme = {
  scheme: 'dark',
  bg: '#07111F',
  card: '#0E1B2E',
  elevated: '#13233A',
  text: '#F2F5F9',
  muted: '#9AA7B8',
  border: '#1F3049',
  chip: '#16283F',
  primary: brand.green,
  onPrimary: '#FFFFFF',
  navy: '#7FA6E6',
  accent: '#F2B13A',
  live: '#FF5A5F',
  skeleton: '#1A2B42',
};

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const font = {
  display: 'BebasNeue_400Regular',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
/** Área táctil mínima recomendada (Apple 44 pt, Android 48 dp). */
export const HIT = 48;
