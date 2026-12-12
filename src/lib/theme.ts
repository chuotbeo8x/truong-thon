import { useColorScheme } from 'react-native';

/**
 * The same colours as the tokens in src/global.css, for the few places that take a colour value
 * instead of a class (tab bar, QR code, loading spinner). Change both together.
 */
const COLORS = {
  light: {
    primary: '#4f46e5',
    background: '#ffffff',
    surface: '#fafafa',
    text: '#18181b',
    muted: '#71717a',
    border: '#e4e4e7',
  },
  dark: {
    primary: '#818cf8',
    background: '#09090b',
    surface: '#18181b',
    text: '#fafafa',
    muted: '#a1a1aa',
    border: '#27272a',
  },
} as const;

export type ThemeColors = Record<keyof (typeof COLORS)['light'], string>;

export function useThemeColors(): ThemeColors {
  return COLORS[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

/** Dark on white in both modes: some banking apps can't read a light-on-dark code. */
export const QR_COLORS = { code: COLORS.light.text, background: COLORS.light.background } as const;
