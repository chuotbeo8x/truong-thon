import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useToast } from '@/components/ui';
import { RosterForm } from '@/features/community/roster-form';
import { useGroupId } from '@/features/groups/use-group-id';

export default function NewRosterScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const groupId = useGroupId();
  return (
    <RosterForm
      groupId={groupId}
      roster={null}
      onSaved={(rosterId) => {
        toast(t('duty.saved'));
        router.replace({ pathname: '/g/[groupId]/duty/[rosterId]', params: { groupId, rosterId } });
      }}
    />
  );
}
