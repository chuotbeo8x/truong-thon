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
