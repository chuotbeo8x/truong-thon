import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceField, MoneyField, SwitchField, TextField } from '@/components/form';
import { Button, Card, IconButton, Screen, Section, Text } from '@/components/ui';
import { Plus, X } from '@/components/ui/icons';
import { LIMITS, meterTemplateSchema, type MeterTemplateInput } from '@/core';
import { useMeterMonthName } from '@/features/fund/meter';

/**
 * The screen with the name, unit and extra charges of a meter collection. Used to make one and to change it.
 * `onSubmit` gets the checked values; the route decides what happens next.
 */
export function MeterTemplateScreen({
  title,
  backTo,
  initial,
  submitLabel,
  pending,
  error,
  onSubmit,
}: {
  title: string;
  backTo: string;
  initial: MeterTemplateInput | null;
  submitLabel: string;
  pending: boolean;
  error?: string | null;
  onSubmit: (value: MeterTemplateInput) => void;
}) {
  const { t } = useTranslation();
  const monthName = useMeterMonthName();
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(meterTemplateSchema),
    mode: 'onBlur',
    defaultValues: initial ?? { name: '', unit: t('meter.defaultUnit'), charges: [] },
  });
  const charges = useFieldArray({ control, name: 'charges' });
  const name = useWatch({ control, name: 'name' });
  const unit = useWatch({ control, name: 'unit' }) || t('meter.defaultUnit');

  return (
    <Screen
      title={title}
      back
      backTo={backTo}
      footer={<Button label={submitLabel} loading={pending} onPress={() => void handleSubmit(onSubmit)()} />}
    >
      <Section>
        <TextField
          control={control}
          name="name"
          label={t('meter.name')}
          placeholder={t('meter.nameExample')}
          hint={t('meter.nameHint', { example: monthName(name || t('meter.sampleName')) })}
          maxLength={LIMITS.collectionNameMax - 20}
        />
        <TextField
          control={control}
          name="unit"
          label={t('meter.unit')}
          placeholder={t('meter.unitExample')}
          maxLength={LIMITS.meterUnitMax}
        />
      </Section>
      <Section title={t('meter.charges')}>
        <Text variant="muted">{t('meter.chargesHint')}</Text>
        {charges.fields.map((field, index) => (
          <Card key={field.id}>
            <View className="flex-row items-center gap-2">
              <Text variant="subheading" className="flex-1">
                {t('meter.charge', { n: index + 1 })}
              </Text>
              <IconButton icon={X} label={t('meter.removeCharge')} onPress={() => charges.remove(index)} />
            </View>
            <TextField
              control={control}
              name={`charges.${index}.name`}
              label={t('meter.chargeName')}
              placeholder={t('meter.chargeNameExample')}
              maxLength={LIMITS.nameMax}
            />
            <MoneyField control={control} name={`charges.${index}.amount`} label={t('meter.chargeAmount')} />
            <ChoiceField
              control={control}
              name={`charges.${index}.basis`}
              label={t('meter.chargeBasis')}
              options={[
                { value: 'perUnit', label: t('meter.perUnit', { unit }) },
                { value: 'perHouse', label: t('meter.perHouse') },
              ]}
            />
            <SwitchField
              control={control}
              name={`charges.${index}.fee`}
              label={t('meter.chargeFee')}
              hint={t('meter.chargeFeeHint')}
            />
          </Card>
        ))}
        {charges.fields.length < LIMITS.meterChargesPerTemplate ? (
          <Button
            variant="secondary"
            icon={Plus}
            label={t('meter.addCharge')}
            onPress={() =>
              charges.append({ name: '', amount: null as unknown as number, basis: 'perUnit', fee: false })
            }
          />
        ) : null}
      </Section>
      {error ? (
        <Text tone="danger" role="alert">
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}
