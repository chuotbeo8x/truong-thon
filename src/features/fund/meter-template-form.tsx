import { zodResolver } from '@hookform/resolvers/zod';
import { Fragment, useMemo } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { z } from 'zod';

import { ChoiceField, MoneyField, NumberInput, SwitchField, TextField } from '@/components/form';
import { Button, Card, HousePlate, IconButton, ListGroup, Screen, Section, Separator, Text } from '@/components/ui';
import { Plus, X } from '@/components/ui/icons';
import { LIMITS, meterTemplateSchema, sortByHouseNumber, type MeterTemplateInput } from '@/core';
import type { HouseholdRow } from '@/data';
import { useMeterMonthName } from '@/features/fund/meter';
import { useErrorText } from '@/hooks/use-error-text';

const initialReading = z
  .number({ message: 'validation.reading' })
  .int('validation.reading')
  .min(0, 'validation.reading')
  .max(LIMITS.meterReadingMax, 'validation.reading')
  .nullable();

const formSchema = z.object({
  name: meterTemplateSchema.shape.name,
  unit: meterTemplateSchema.shape.unit,
  charges: meterTemplateSchema.shape.charges,
  initialList: z.array(z.object({ householdId: z.string(), houseNo: z.string(), value: initialReading })),
});

type FormValue = z.output<typeof formSchema>;

/**
 * The screen with the name, unit, extra charges, and optional baseline readings of a meter collection.
 * Used both to create and to edit a template; the route handles persistence and navigation.
 */
export function MeterTemplateScreen({
  title,
  backTo,
  households,
  initial,
  submitLabel,
  pending,
  error,
  onSubmit,
  secondaryLabel,
  secondaryPending,
  onSecondarySubmit,
}: {
  title: string;
  backTo: string;
  households: readonly HouseholdRow[];
  initial: MeterTemplateInput | null;
  submitLabel: string;
  pending: boolean;
  error?: string | null;
  onSubmit: (value: MeterTemplateInput) => void;
  secondaryLabel?: string;
  secondaryPending?: boolean;
  onSecondarySubmit?: (value: MeterTemplateInput) => void;
}) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const monthName = useMeterMonthName();
  const sortedHouseholds = useMemo(() => sortByHouseNumber(households), [households]);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(formSchema),
    mode: 'onBlur',
    defaultValues: {
      name: initial?.name ?? '',
      unit: initial?.unit ?? t('meter.defaultUnit'),
      charges: initial?.charges ?? [],
      initialList: sortedHouseholds.map((h) => ({
        householdId: h.id,
        houseNo: h.houseNo,
        value: initial?.initialReadings?.[h.id] ?? null,
      })),
    },
  });
  const charges = useFieldArray({ control, name: 'charges' });
  const name = useWatch({ control, name: 'name' });
  const unit = useWatch({ control, name: 'unit' }) || t('meter.defaultUnit');

  const toInput = (value: FormValue): MeterTemplateInput => ({
    name: value.name,
    unit: value.unit,
    charges: value.charges,
    initialReadings: Object.fromEntries(
      value.initialList.flatMap((row) => (row.value === null ? [] : [[row.householdId, row.value]])),
    ),
  });

  return (
    <Screen
      title={title}
      back
      backTo={backTo}
      footer={
        secondaryLabel && onSecondarySubmit ? (
          <View className="flex-row gap-2">
            <Button
              className="flex-1"
              variant="secondary"
              label={secondaryLabel}
              loading={secondaryPending}
              disabled={pending}
              onPress={() => void handleSubmit((v) => onSecondarySubmit(toInput(v)))()}
            />
            <Button
              className="flex-1"
              label={submitLabel}
              loading={pending}
              disabled={secondaryPending}
              onPress={() => void handleSubmit((v) => onSubmit(toInput(v)))()}
            />
          </View>
        ) : (
          <Button label={submitLabel} loading={pending} onPress={() => void handleSubmit((v) => onSubmit(toInput(v)))()} />
        )
      }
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
      {sortedHouseholds.length > 0 ? (
        <Section title={t('meter.initialReadings')}>
          <Text variant="muted">{t('meter.initialReadingsHint')}</Text>
          <ListGroup>
            {sortedHouseholds.map((h, index) => {
              const rowError = errors.initialList?.[index]?.value?.message;
              return (
                <Fragment key={h.id}>
                  {index > 0 ? <Separator /> : null}
                  <View className="gap-1 px-4 py-3">
                    <View className="flex-row items-center gap-3">
                      <View className="flex-1 flex-row items-center gap-2">
                        <HousePlate houseNo={h.houseNo} size="sm" />
                        {h.name ? (
                          <Text variant="muted" numberOfLines={1} className="flex-1">
                            {h.name}
                          </Text>
                        ) : null}
                      </View>
                      <View className="w-28">
                        <NumberInput
                          control={control}
                          name={`initialList.${index}.value`}
                          accessibilityLabel={t('meter.initialOf', { houseNo: h.houseNo })}
                          placeholder={t('meter.initialPlaceholder')}
                        />
                      </View>
                    </View>
                    {rowError ? (
                      <Text variant="muted" tone="danger" role="alert">
                        {errorText(rowError)}
                      </Text>
                    ) : null}
                  </View>
                </Fragment>
              );
            })}
          </ListGroup>
        </Section>
      ) : null}
      {error ? (
        <Text tone="danger" role="alert">
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}
