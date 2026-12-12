import * as Linking from 'expo-linking';

/** The address households open: the group's public page, on whatever site or app this build runs as. */
export function publicPageUrl(slug: string): string {
  return Linking.createURL(`/t/${slug}`);
}

export function inviteUrl(token: string): string {
  return Linking.createURL(`/moi/${token}`);
}

/** One notice on the group's public page. */
export function noticePageUrl(slug: string, noticeId: string): string {
  return Linking.createURL(`/t/${slug}/n/${noticeId}`);
}

/** One collection's page, with its QR code. */
export function collectionPageUrl(slug: string, collectionId: string): string {
  return Linking.createURL(`/t/${slug}/c/${collectionId}`);
}

/** The link a helper opens to take over as leader. */
export function leadershipUrl(token: string): string {
  return Linking.createURL(`/nhan-quyen/${token}`);
}

/** One poll on the group's public page, where each house picks its answer. */
export function pollPageUrl(slug: string, pollId: string): string {
  return Linking.createURL(`/t/${slug}/p/${pollId}`);
}

/** What the group keeps about each household, who sees it and how to have it removed. */
export function privacyPageUrl(slug: string): string {
  return Linking.createURL(`/t/${slug}/du-lieu`);
}
