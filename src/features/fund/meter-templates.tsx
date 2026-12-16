import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, IconTile, QueryState, Section, Text, useToast } from '@/components/ui';
import { Gauge, Pencil, Plus } from '@/components/ui/icons';
import { can, meterMonth, type Role } from '@/core';
import type { MeterTemplate } from '@/data';
import { useCollections, useCreateMeterMonth, useMeterTemplates } from '@/features/fund/fund';
import { useMeterMonthName } from '@/features/fund/meter';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

/** The saved meter collections ("Tiền nước"), each with a button that makes this month's collection. */
export function MeterTemplates({ groupId, role }: { groupId: string; role: Role | null }) {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const templates = useMeterTemplates(groupId);
  const collections = useCollections(groupId);
  const createMonth = useCreateMeterMonth(groupId);
  const monthName = useMeterMonthName();
  const { month } = meterMonth();
  const canTemplate = can(role, 'meter.template');

  const openReadings = (collectionId: string) =>
    router.replace({ pathname: '/g/[groupId]/collection/[collectionId]/readings', params: { groupId, collectionId } });
  const newTemplate = () => router.push({ pathname: '/g/[groupId]/meter/new', params: { groupId } });

  const thisMonth = (template: MeterTemplate) => {
    const name = monthName(template.name);
    return { name, existing: collections.data?.find((c) => c.meter?.templateId === template.id && c.name === name) };
  };

  const make = (template: MeterTemplate) => {
    const { name, existing } = thisMonth(template);
    if (existing) {
      router.replace({
        pathname: '/g/[groupId]/collection/[collectionId]',
        params: { groupId, collectionId: existing.id },
      });
      return;
    }
    createMonth.mutate(
      { templateId: template.id, name },
      {
        onSuccess: (collectionId) => {
          toast(t('meter.monthCreated', { name }));
          openReadings(collectionId);
        },
      },
    );
  };

  return (
    <QueryState query={templates}>
      {(list) => (
        <Section title={t('meter.templates')}>
          {list.length === 0 ? (
            <Text variant="muted">{canTemplate ? t('meter.templatesEmpty') : t('meter.leaderOnly')}</Text>
          ) : null}
          {list.map((template) => {
            const { existing } = thisMonth(template);
            return (
              <Card key={template.id}>
                <View className="flex-row items-start gap-3">
                  <IconTile icon={Gauge} kind="income" />
                  <View className="flex-1 gap-0.5">
                    <Text variant="subheading">{template.name}</Text>
                    <Text variant="muted">
                      {template.charges.length
                        ? t('meter.templateLine', { unit: template.unit, n: template.charges.length })
                        : t('meter.templateLineNoCharge', { unit: template.unit })}
                    </Text>
                  </View>
                </View>
                <View className="flex-row flex-wrap gap-2">
                  {can(role, 'collection.create') || existing ? (
                    <Button
                      className="flex-1"
                      variant="secondary"
                      label={existing ? t('meter.openMonth', { month }) : t('meter.createMonth', { month })}
                      loading={createMonth.isPending && createMonth.variables?.templateId === template.id}
                      onPress={() => make(template)}
                    />
                  ) : null}
                  {canTemplate ? (
                    <Button
                      variant="ghost"
                      icon={Pencil}
                      label={t('meter.editTemplate')}
                      onPress={() =>
                        router.push({
                          pathname: '/g/[groupId]/meter/[templateId]',
                          params: { groupId, templateId: template.id },
                        })
                      }
                    />
                  ) : null}
                </View>
              </Card>
            );
          })}
          {createMonth.error ? (
            <Text tone="danger" role="alert">
              {errorText(toAppError(createMonth.error).key)}
            </Text>
          ) : null}
          {canTemplate ? (
            <Button
              variant={list.length ? 'ghost' : 'primary'}
              icon={Plus}
              label={list.length ? t('meter.newAnother') : t('meter.newTemplate')}
              onPress={newTemplate}
            />
          ) : null}
        </Section>
      )}
    </QueryState>
  );
}
