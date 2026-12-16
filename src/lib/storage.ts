import AsyncStorage from '@react-native-async-storage/async-storage';

import { logger } from './logger';

/** The one way to keep small things on this phone or browser (language, last house number, offline queue). */
export const storage = {
  async get<T>(key: string): Promise<T | null> {
    const raw = await AsyncStorage.getItem(key);
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch (error) {
      logger.warn('storage.parse_failed', { key, error });
      return null;
    }
  },
  async set<T>(key: string, value: T): Promise<void> {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  },
  async remove(key: string): Promise<void> {
    await AsyncStorage.removeItem(key);
  },
};

export const STORAGE_KEYS = {
  language: 'tt.language',
  rememberedHouse: (groupSlug: string) => `tt.house.${groupSlug}`,
  recentGroups: 'tt.recent-groups',
  meterDraft: (collectionId: string) => `tt.meter-draft.${collectionId}`,
  pushToken: (scope: string) => `tt.push.${scope}`,
  offlineQueue: 'tt.offline-queue',
  returnTo: 'tt.return-to',
} as const;
