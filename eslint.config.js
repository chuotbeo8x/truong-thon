// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const i18next = require('eslint-plugin-i18next');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*', 'functions/*', 'public/*'],
  },
  {
    // Screens and components must not hold visible text: it goes in src/locales.
    // Checked: text between tags and the props people see or hear. Props like variant="muted" are code.
    files: ['src/app/**/*.tsx', 'src/components/**/*.tsx', 'src/features/**/*.tsx'],
    plugins: { i18next },
    rules: {
      'i18next/no-literal-string': [
        'error',
        {
          mode: 'jsx-only',
          'jsx-attributes': {
            include: ['^(label|title|eyebrow|subtitle|message|hint|placeholder|accessibilityLabel|accessibilityHint)$'],
          },
          // can(role, 'expense.delete') names a permission, not text.
          callees: { exclude: ['i18n(ext)?', 't', 'require', 'can'] },
        },
      ],
    },
  },
  {
    rules: {
      'no-console': 'error',
      // Icons come from src/components/ui/icons.ts, one file each; the package root carries every icon.
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'lucide-react-native',
              message: "Import icons from '@/components/ui/icons'.",
              allowTypeImports: true,
            },
          ],
        },
      ],
    },
  },
]);
