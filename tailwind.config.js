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
      brand: { DEFAULT: color('brand'), foreground: color('brand-foreground') },
      background: color('background'),
      surface: color('surface'),
      text: { DEFAULT: color('text'), muted: color('text-muted') },
      border: color('border'),
      success: color('success'),
      warning: color('warning'),
      danger: { DEFAULT: color('danger'), foreground: color('primary-foreground') },
      kind: {
        notice: color('kind-notice'),
        income: color('kind-income'),
        expense: color('kind-expense'),
        group: color('kind-group'),
        poll: color('kind-poll'),
        duty: color('kind-duty'),
        family: color('kind-family'),
      },
    },
    fontSize: {
      xs: ['12px', { lineHeight: '18px' }],
      sm: ['14px', { lineHeight: '21px' }],
      base: ['16px', { lineHeight: '24px' }],
      lg: ['20px', { lineHeight: '30px' }],
      xl: ['24px', { lineHeight: '34px' }],
      '2xl': ['30px', { lineHeight: '40px' }],
    },
    // Be Vietnam Pro, one file per weight (Android and web can't pick a weight from one family).
    // font-normal / font-medium / font-semibold / font-bold choose the file; there is no separate font-weight.
    fontFamily: {
      normal: ['BeVietnamPro_400Regular', 'system-ui', 'sans-serif'],
      medium: ['BeVietnamPro_500Medium', 'system-ui', 'sans-serif'],
      semibold: ['BeVietnamPro_600SemiBold', 'system-ui', 'sans-serif'],
      bold: ['BeVietnamPro_700Bold', 'system-ui', 'sans-serif'],
    },
    fontWeight: {},
    borderRadius: {
      none: '0px',
      md: '8px',
      lg: '12px',
      xl: '16px',
      '2xl': '24px',
      full: '9999px',
    },
    extend: {
      maxWidth: { screen: '1024px' },
      minHeight: { textarea: '96px' },
      // One soft shadow for anything that sits on the page (cards, list groups, the bar under the band).
      boxShadow: { card: '0 1px 2px rgb(22 32 51 / 0.05), 0 4px 14px rgb(22 32 51 / 0.07)' },
    },
  },
  plugins: [],
};
