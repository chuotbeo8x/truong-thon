// Design tokens: the only place colors, sizes and spacing are set (see ui-standard).
// Colors come from CSS variables in src/global.css, so light and dark share one class name.
const color = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'media',
  // Spacing uses Tailwind's default 4px steps; screens stick to 1, 2, 3, 4, 6, 8, 12 (4 to 48px).
  theme: {
    colors: {
      transparent: 'transparent',
      primary: { DEFAULT: color('primary'), foreground: color('primary-foreground') },
      background: color('background'),
      surface: color('surface'),
      text: { DEFAULT: color('text'), muted: color('text-muted') },
      border: color('border'),
      success: color('success'),
      warning: color('warning'),
      danger: { DEFAULT: color('danger'), foreground: color('primary-foreground') },
    },
    fontSize: {
      xs: ['12px', { lineHeight: '18px' }],
      sm: ['14px', { lineHeight: '21px' }],
      base: ['16px', { lineHeight: '24px' }],
      lg: ['20px', { lineHeight: '30px' }],
      xl: ['24px', { lineHeight: '34px' }],
      '2xl': ['30px', { lineHeight: '40px' }],
    },
    borderRadius: {
      none: '0px',
      md: '8px',
      lg: '12px',
      full: '9999px',
    },
    extend: {
      maxWidth: { screen: '1024px' },
      minHeight: { textarea: '96px' },
    },
  },
  plugins: [],
};
