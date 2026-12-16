import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { QueryState, Screen, useToast } from '@/components/ui';
import { meterMonth } from '@/core';
import { useCreateMeterTemplate, useSaveMeterTemplate } from '@/features/fund/fund';
import { useMeterMonthName } from '@/features/fund/meter';
import { MeterTemplateScreen } from '@/features/fund/meter-template-form';
import { useGroupId } from '@/features/groups/use-group-id';
import { useHouseholds } from '@/features/households/households';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

/** Sets up a collection by meter reading, with optional initial baseline readings and immediate or deferred month creation. */
export default function NewMeterTemplateScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const households = useHouseholds(groupId);
  const create = useCreateMeterTemplate(groupId);
  const saveOnly = useSaveMeterTemplate(groupId, null);
  const monthName = useMeterMonthName();
  const { month } = meterMonth();
  const backTo = `/g/${groupId}/collection/new`;
  const mutationError = create.error ?? saveOnly.error;

  if (!households.data) {
    return (
      <Screen title={t('meter.newTemplateTitle')} back backTo={backTo}>
        <QueryState query={households}>{() => null}</QueryState>
      </Screen>
    );
  }

  return (
    <MeterTemplateScreen
      title={t('meter.newTemplateTitle')}
      backTo={backTo}
      households={households.data}
      initial={null}
      submitLabel={t('meter.saveAndCreate', { month })}
      pending={create.isPending}
      secondaryLabel={t('meter.saveTemplateOnly')}
      secondaryPending={saveOnly.isPending}
      error={mutationError ? errorText(toAppError(mutationError).key) : null}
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
      onSecondarySubmit={(input) =>
        saveOnly.mutate(input, {
          onSuccess: () => {
            toast(t('meter.templateSaved'));
            if (router.canGoBack()) router.back();
            else router.replace(backTo as never);
          },
        })
      }
    />
  );
}
