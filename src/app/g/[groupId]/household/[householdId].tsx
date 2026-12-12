import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button, EmptyState, Screen, useToast } from '@/components/ui';
import { can } from '@/core';
import { useGroup } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { HouseholdForm } from '@/features/households/household-form';
import { useDeleteHousehold, useHouseholds, useRestoreHousehold } from '@/features/households/households';

export default function EditHouseholdScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const groupId = useGroupId();
  const { householdId } = useLocalSearchParams<{ householdId: string }>();
  const group = useGroup(groupId);
  const households = useHouseholds(groupId);
  const remove = useDeleteHousehold(groupId);
  const restore = useRestoreHousehold(groupId);

  if (households.isPending) return <Screen back title={t('tabs.households')}>{null}</Screen>;
  const household = households.data?.find((h) => h.id === householdId);
  if (!household) {
    return (
      <Screen back backTo={`/g/${groupId}/households`} title={t('tabs.households')}>
        <EmptyState message={t('household.gone')} />
      </Screen>
    );
  }

  const deleteHousehold = () =>
    remove.mutate(household.id, {
      onSuccess: () => {
        toast(t('household.deleted', { houseNo: household.houseNo }), {
          action: { label: t('actions.undo'), onPress: () => restore.mutate(household) },
        });
        router.back();
      },
    });

  return (
    <HouseholdForm
      household={household}
      extra={
        can(group.data?.role ?? null, 'household.delete') ? (
          <Button variant="secondary" label={t('household.delete')} loading={remove.isPending} onPress={deleteHousehold} />
        ) : null
      }
    />
  );
}
