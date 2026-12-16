import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

import { readWebUrl } from './env';

function normalizePath(path: string): string {
  return path.startsWith('/') ? path : `/${path}`;
}

/** Builds a web URL when EXPO_PUBLIC_WEB_URL or web origin is available, falling back to Linking.createURL. */
export function appUrl(path: string): string {
  const clean = normalizePath(path);
  const webUrl = readWebUrl();
  if (webUrl) return `${webUrl}${clean}`;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const base = (process.env.EXPO_BASE_URL ?? '').replace(/\/+$/, '');
    return `${window.location.origin}${base}${clean}`;
  }
  return Linking.createURL(clean);
}

/** The address households open: the group's public page, on whatever site or app this build runs as. */
export function publicPageUrl(slug: string): string {
  return appUrl(`/t/${slug}`);
}

export function inviteUrl(token: string): string {
  return appUrl(`/moi/${token}`);
}

/** One notice on the group's public page. */
export function noticePageUrl(slug: string, noticeId: string): string {
  return appUrl(`/t/${slug}/n/${noticeId}`);
}

/** One collection's page, with its QR code. */
export function collectionPageUrl(slug: string, collectionId: string): string {
  return appUrl(`/t/${slug}/c/${collectionId}`);
}

/** The link a helper opens to take over as leader. */
export function leadershipUrl(token: string): string {
  return appUrl(`/nhan-quyen/${token}`);
}

/** One poll on the group's public page, where each house picks its answer. */
export function pollPageUrl(slug: string, pollId: string): string {
  return appUrl(`/t/${slug}/p/${pollId}`);
}

/** What the group keeps about each household, who sees it and how to have it removed. */
export function privacyPageUrl(slug: string): string {
  return appUrl(`/t/${slug}/du-lieu`);
}
