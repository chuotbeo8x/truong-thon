import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EmptyState, QueryState, Screen, useToast } from '@/components/ui';
import { useRosters } from '@/features/community/duty';
import { RosterForm } from '@/features/community/roster-form';
import { useGroupId } from '@/features/groups/use-group-id';

export default function EditRosterScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const groupId = useGroupId();
  const { rosterId } = useLocalSearchParams<{ rosterId: string }>();
  const rosters = useRosters(groupId);
  const roster = rosters.data?.find((r) => r.id === rosterId);
  if (roster)
    return (
      <RosterForm
        groupId={groupId}
        roster={roster}
        onSaved={() => {
          toast(t('duty.saved'));
          router.back();
        }}
      />
    );
  return (
    <Screen title={t('duty.edit')} back backTo={`/g/${groupId}/community`}>
      <QueryState query={rosters}>{() => <EmptyState message={t('notFound', { ns: 'errors' })} />}</QueryState>
    </Screen>
  );
}
