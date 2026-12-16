import { useColorScheme } from 'react-native';

/**
 * The same colours as the tokens in src/global.css, for the few places that take a colour value
 * instead of a class (tab bar, QR code, loading spinner). Change both together.
 */
const COLORS = {
  light: {
    primary: '#1e4e9e',
    background: '#f4f6fa',
    surface: '#ffffff',
    text: '#162033',
    muted: '#546075',
    border: '#dae0ea',
  },
  dark: {
    primary: '#8eb0f0',
    background: '#0c111a',
    surface: '#151c28',
    text: '#edf1f7',
    muted: '#9aa6b8',
    border: '#263042',
  },
} as const;

export type ThemeColors = Record<keyof (typeof COLORS)['light'], string>;

export function useThemeColors(): ThemeColors {
  return COLORS[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

/** Dark on white in both modes: some banking apps can't read a light-on-dark code. */
export const QR_COLORS = { code: COLORS.light.text, background: COLORS.light.background } as const;
