import * as Linking from 'expo-linking';

/** The address households open: the group's public page, on whatever site or app this build runs as. */
export function publicPageUrl(slug: string): string {
  return Linking.createURL(`/t/${slug}`);
}

export function inviteUrl(token: string): string {
  return Linking.createURL(`/moi/${token}`);
}
