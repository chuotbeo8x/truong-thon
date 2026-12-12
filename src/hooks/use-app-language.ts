import { useEffect } from 'react';

import i18n, { deviceLanguage, LANGUAGES, type Language } from '@/lib/i18n';
import { storage, STORAGE_KEYS } from '@/lib/storage';

function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

/** Applies the language saved in Settings, or the device language the first time. */
export function useAppLanguage(): void {
  useEffect(() => {
    let active = true;
    storage.get<string>(STORAGE_KEYS.language).then((saved) => {
      if (!active) return;
      const language = isLanguage(saved) ? saved : deviceLanguage();
      if (language !== i18n.language) void i18n.changeLanguage(language);
    });
    return () => {
      active = false;
    };
  }, []);
}

export async function setAppLanguage(language: Language): Promise<void> {
  await storage.set(STORAGE_KEYS.language, language);
  await i18n.changeLanguage(language);
}
