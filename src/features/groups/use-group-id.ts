import { useLocalSearchParams } from 'expo-router';

/** The group the current screen belongs to, from the address /g/<groupId>/… */
export function useGroupId(): string {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  return groupId;
}
