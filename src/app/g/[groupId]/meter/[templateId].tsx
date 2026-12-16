import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EmptyState, QueryState, Screen, useToast } from '@/components/ui';
import { Gauge } from '@/components/ui/icons';
import { useMeterTemplates, useSaveMeterTemplate } from '@/features/fund/fund';
import { MeterTemplateScreen } from '@/features/fund/meter-template-form';
import { useGroupId } from '@/features/groups/use-group-id';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

/** Changes the name, unit or extra charges. Months already made keep what they had. */
export default function EditMeterTemplateScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const { templateId } = useLocalSearchParams<{ templateId: string }>();
  const templates = useMeterTemplates(groupId);
  const save = useSaveMeterTemplate(groupId, templateId);
  const backTo = `/g/${groupId}/collection/new`;

  return (
    <QueryState query={templates}>
      {(list) => {
        const template = list.find((x) => x.id === templateId);
        if (!template)
          return (
            <Screen title={t('meter.editTemplateTitle')} back backTo={backTo}>
              <EmptyState icon={Gauge} message={t('meter.notFound')} />
            </Screen>
          );
        return (
          <MeterTemplateScreen
            title={t('meter.editTemplateTitle')}
            backTo={backTo}
            initial={{ name: template.name, unit: template.unit, charges: template.charges.map((c) => ({ ...c })) }}
            submitLabel={t('meter.saveTemplate')}
            pending={save.isPending}
            error={save.error ? errorText(toAppError(save.error).key) : null}
            onSubmit={(input) =>
              save.mutate(input, {
                onSuccess: () => {
                  toast(t('meter.templateSaved'));
                  if (router.canGoBack()) router.back();
                  else router.replace(backTo as never);
                },
              })
            }
          />
        );
      }}
    </QueryState>
  );
}
