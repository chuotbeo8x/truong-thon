import { useTranslation } from 'react-i18next';

/**
 * Turns an error key from src/core/schemas or src/lib/errors ("validation.required") into the sentence
 * in locales/<lang>/errors.json. Keys come from code, so they are not known to the type checker.
 */
export function useErrorText() {
  const { t } = useTranslation('errors');
  return (key: string | undefined, options?: Record<string, unknown>): string | undefined =>
    key ? (t as unknown as (k: string, o?: Record<string, unknown>) => string)(key, options) : undefined;
}
