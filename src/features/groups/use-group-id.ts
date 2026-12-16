import { useGlobalSearchParams, useLocalSearchParams } from 'expo-router';

/**
 * The group the current screen belongs to, from the address /g/<groupId>/…
 * A tab opened from the tab bar gets no local params on web, so fall back to the address itself.
 */
export function useGroupId(): string {
  const local = useLocalSearchParams<{ groupId?: string }>();
  const global = useGlobalSearchParams<{ groupId?: string }>();
  return String(local.groupId ?? global.groupId ?? '');
}
