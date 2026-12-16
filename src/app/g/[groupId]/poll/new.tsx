import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Plus, X } from '@/components/ui/icons';
import { useController, useForm, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { DateField, SwitchField, TextField } from '@/components/form';
import { Button, FormField, Icon, Input, Screen, Section, Text, useToast } from '@/components/ui';
import { LIMITS, pollSchema, type PollInput } from '@/core';
import { useCreatePoll } from '@/features/community/polls';
import { useGroupId } from '@/features/groups/use-group-id';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

export default function NewPollScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const create = useCreatePoll(groupId);
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(pollSchema),
    mode: 'onBlur',
    defaultValues: {
      question: '',
      note: '',
      options: [t('poll.agree'), t('poll.disagree')],
      closesOn: null,
      showResults: false,
    } satisfies PollInput,
  });

  const submit = handleSubmit((value) =>
    create.mutate(value, {
      onSuccess: (pollId) => {
        toast(t('poll.created'));
        router.replace({ pathname: '/g/[groupId]/poll/[pollId]', params: { groupId, pollId } });
      },
    }),
  );

  return (
    <Screen
      title={t('poll.new')}
      back
      backTo={`/g/${groupId}/community`}
      footer={<Button label={t('poll.send')} loading={create.isPending} onPress={() => void submit()} />}
    >
      <Section>
        <TextField
          control={control}
          name="question"
          label={t('poll.question')}
          placeholder={t('poll.questionExample')}
          maxLength={LIMITS.pollQuestionMax}
          multiline
        />
        <TextField
          control={control}
          name="note"
          label={t('poll.note')}
          hint={t('poll.noteHint')}
          maxLength={LIMITS.pollNoteMax}
          optional
          multiline
        />
        <OptionsField control={control} />
        <DateField control={control} name="closesOn" label={t('poll.closesOnLabel')} hint={t('poll.closesOnHint')} optional />
        <SwitchField control={control} name="showResults" label={t('poll.showResults')} hint={t('poll.showResultsHint')} />
      </Section>
      {create.error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(create.error).key)}
        </Text>
      ) : null}
    </Screen>
  );
}

/** The choices households pick from: 2 to 6 short lines. */
function OptionsField({ control }: { control: Control<PollInput, unknown, unknown> }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { field, fieldState } = useController({ control, name: 'options' });
  const options = (field.value ?? []) as string[];
  const error = fieldState.error;
  const message =
    error?.message ??
    (Array.isArray(error) ? (error as ({ message?: string } | undefined)[]).find((e) => e?.message)?.message : undefined);
  const set = (next: string[]) => field.onChange(next);
  return (
    <FormField label={t('poll.options')} hint={t('poll.optionsHint')} error={errorText(message)}>
      <View className="gap-2">
        {options.map((option, index) => (
          <View key={index} className="flex-row items-center gap-2">
            <View className="flex-1">
              <Input
                value={option}
                maxLength={LIMITS.pollOptionMax}
                accessibilityLabel={t('poll.optionN', { n: index + 1 })}
                onChangeText={(text) => set(options.map((o, i) => (i === index ? text : o)))}
                onBlur={field.onBlur}
              />
            </View>
            {options.length > LIMITS.pollOptionsMin ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('poll.removeOption', { n: index + 1 })}
                onPress={() => set(options.filter((_, i) => i !== index))}
                className="min-h-11 min-w-11 items-center justify-center rounded-md active:bg-primary/10"
              >
                <Icon as={X} size={20} tone="muted" />
              </Pressable>
            ) : null}
          </View>
        ))}
        {options.length < LIMITS.pollOptionsMax ? (
          <Button variant="ghost" icon={Plus} label={t('poll.addOption')} onPress={() => set([...options, ''])} />
        ) : null}
      </View>
    </FormField>
  );
}
