import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useToast } from '@/components/ui';
import { meterMonth } from '@/core';
import { useCreateMeterTemplate } from '@/features/fund/fund';
import { useMeterMonthName } from '@/features/fund/meter';
import { MeterTemplateScreen } from '@/features/fund/meter-template-form';
import { useGroupId } from '@/features/groups/use-group-id';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

/** Sets up a collection by meter reading and makes this month's collection from it straight away. */
export default function NewMeterTemplateScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const create = useCreateMeterTemplate(groupId);
  const monthName = useMeterMonthName();
  const { month } = meterMonth();

  return (
    <MeterTemplateScreen
      title={t('meter.newTemplateTitle')}
      backTo={`/g/${groupId}/collection/new`}
      initial={null}
      submitLabel={t('meter.saveAndCreate', { month })}
      pending={create.isPending}
      error={create.error ? errorText(toAppError(create.error).key) : null}
      onSubmit={(input) => {
        const name = monthName(input.name);
        create.mutate(
          { input, monthName: name },
          {
            onSuccess: (collectionId) => {
              toast(t('meter.monthCreated', { name }));
              router.replace({
                pathname: '/g/[groupId]/collection/[collectionId]/readings',
                params: { groupId, collectionId },
              });
            },
          },
        );
      }}
    />
  );
}
