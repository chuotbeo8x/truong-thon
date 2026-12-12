import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import enCommon from '@/locales/en/common.json';
import enErrors from '@/locales/en/errors.json';
import viCommon from '@/locales/vi/common.json';
import viErrors from '@/locales/vi/errors.json';

export const LANGUAGES = ['vi', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

export const resources = {
  vi: { common: viCommon, errors: viErrors },
  en: { common: enCommon, errors: enErrors },
} as const;

/** Device language if we have it, Vietnamese otherwise. */
export function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode;
  return code === 'en' ? 'en' : 'vi';
}

// eslint-disable-next-line import/no-named-as-default-member -- i18next's documented setup
i18n.use(initReactI18next).init({
  resources,
  // Start in Vietnamese so the pre-built web page matches; useAppLanguage() then applies the saved or device language.
  lng: 'vi',
  fallbackLng: 'vi',
  defaultNS: 'common',
  ns: ['common', 'errors'],
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
