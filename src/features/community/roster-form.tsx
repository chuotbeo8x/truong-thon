import { zodResolver } from '@hookform/resolvers/zod';
import { useController, useForm, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { DateField, TextField } from '@/components/form';
import { Button, ChoiceGroup, FormField, QueryState, Screen, Section, Text } from '@/components/ui';
import { LIMITS, rosterSchema, sortByHouseNumber, type RosterInput } from '@/core';
import type { DutyRoster } from '@/data';
import { useHouseholds } from '@/features/households/households';
import { useErrorText } from '@/hooks/use-error-text';
import { todayIso } from '@/lib/dates';
import { toAppError } from '@/lib/errors';

import { useSaveRoster } from './duty';
import { HouseGrid } from './house-grid';

/** Make or change a duty roster. The same screen for "Thêm lịch trực" and "Sửa lịch trực". */
export function RosterForm({
  groupId,
  roster,
  onSaved,
}: {
  groupId: string;
  roster: DutyRoster | null;
  onSaved: (rosterId: string) => void;
}) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const save = useSaveRoster(groupId, roster?.id ?? null);
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(rosterSchema),
    mode: 'onBlur',
    defaultValues: {
      name: roster?.name ?? '',
      startOn: roster?.startOn ?? todayIso(),
      everyWeeks: roster?.everyWeeks ?? 1,
      housesPerTurn: roster?.housesPerTurn ?? 2,
      skipIds: roster?.skipIds ?? [],
    } satisfies RosterInput,
  });
  const submit = handleSubmit((value) => save.mutate(value, { onSuccess: onSaved }));

  return (
    <Screen
      title={roster ? t('duty.edit') : t('duty.new')}
      back
      backTo={roster ? `/g/${groupId}/duty/${roster.id}` : `/g/${groupId}/community`}
      footer={<Button label={t('actions.save')} loading={save.isPending} onPress={() => void submit()} />}
    >
      <Section>
        <TextField
          control={control}
          name="name"
          label={t('duty.name')}
          placeholder={t('duty.nameExample')}
          maxLength={LIMITS.rosterNameMax}
        />
        <DateField control={control} name="startOn" label={t('duty.startOn')} hint={t('duty.startOnHint')} />
        <NumberChoice
          control={control}
          name="everyWeeks"
          label={t('duty.everyLabel')}
          values={[1, 2, 4]}
          text={(n) => t(`duty.every.${n as 1 | 2 | 4}`)}
        />
        <NumberChoice
          control={control}
          name="housesPerTurn"
          label={t('duty.housesPerTurn')}
          values={[1, 2, 3, 4, 5]}
          text={(n) => String(n)}
        />
      </Section>
      <TakingTurns groupId={groupId} control={control} />
      {save.error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(save.error).key)}
        </Text>
      ) : null}
    </Screen>
  );
}

function NumberChoice({
  control,
  name,
  label,
  values,
  text,
}: {
  control: Control<RosterInput, unknown, unknown>;
  name: 'everyWeeks' | 'housesPerTurn';
  label: string;
  values: number[];
  text: (n: number) => string;
}) {
  const { field } = useController({ control, name });
  return (
    <FormField label={label}>
      <ChoiceGroup
        label={label}
        value={String(field.value)}
        options={values.map((n) => ({ value: String(n), label: text(n) }))}
        onChange={(v) => field.onChange(Number(v))}
      />
    </FormField>
  );
}

/** Every house takes turns unless the leader taps it off, such as a house standing empty. */
function TakingTurns({ groupId, control }: { groupId: string; control: Control<RosterInput, unknown, unknown> }) {
  const { t } = useTranslation();
  const households = useHouseholds(groupId);
  const { field } = useController({ control, name: 'skipIds' });
  const skipIds = (field.value ?? []) as string[];
  return (
    <Section title={t('duty.takingTurns')}>
      <Text variant="muted">{t('duty.takingTurnsHint')}</Text>
      <QueryState query={households}>
        {(rows) => {
          const sorted = sortByHouseNumber(rows);
          return (
            <>
              <Text variant="caption">
                {t('duty.takingCount', { count: sorted.length - skipIds.filter((id) => rows.some((h) => h.id === id)).length })}
              </Text>
              <HouseGrid
                label={t('duty.takingTurns')}
                houses={sorted}
                selected={sorted.filter((h) => !skipIds.includes(h.id)).map((h) => h.id)}
                onToggle={(id) =>
                  field.onChange(skipIds.includes(id) ? skipIds.filter((x) => x !== id) : [...skipIds, id])
                }
              />
            </>
          );
        }}
      </QueryState>
    </Section>
  );
}
