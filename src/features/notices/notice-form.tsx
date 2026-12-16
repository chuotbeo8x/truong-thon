import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { DateField, SwitchField, TextField } from '@/components/form';
import { Button, Screen, Section, Text } from '@/components/ui';
import { LIMITS, noticeSchema, type NoticeInput } from '@/core';
import type { Notice } from '@/data';
import { useErrorText } from '@/hooks/use-error-text';
import { parseHourMinute, toLocalDayAndTime, toLocalIsoDateTime } from '@/lib/dates';
import { toAppError } from '@/lib/errors';

const formSchema = z
  .object({
    title: noticeSchema.shape.title,
    body: noticeSchema.shape.body,
    needsAck: z.boolean(),
    hasMeeting: z.boolean(),
    meetingDay: z.string().nullable(),
    meetingTime: z.string(),
  })
  .superRefine((value, ctx) => {
    if (!value.hasMeeting) return;
    if (!value.meetingDay || !/^\d{4}-\d{2}-\d{2}$/.test(value.meetingDay)) {
      ctx.addIssue({ code: 'custom', path: ['meetingDay'], message: 'validation.date' });
    }
    if (!parseHourMinute(value.meetingTime)) {
      ctx.addIssue({ code: 'custom', path: ['meetingTime'], message: 'validation.time' });
    }
  });

/** Shared create/edit notice form with optional meeting date/time fields. */
export function NoticeForm({
  title,
  initial,
  submitLabel,
  pending,
  error,
  backTo,
  onSubmit,
}: {
  title: string;
  initial?: Notice;
  submitLabel: string;
  pending: boolean;
  error: unknown;
  backTo: string;
  onSubmit: (input: NoticeInput) => void;
}) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const meeting = initial?.meetingAt ? toLocalDayAndTime(initial.meetingAt) : null;
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(formSchema),
    mode: 'onBlur',
    defaultValues: {
      title: initial?.title ?? '',
      body: initial?.body ?? '',
      needsAck: initial?.needsAck ?? true,
      hasMeeting: !!meeting,
      meetingDay: meeting?.day ?? null,
      meetingTime: meeting?.time ?? '',
    },
  });
  const hasMeeting = useWatch({ control, name: 'hasMeeting' });

  const submit = handleSubmit((value) => {
    const time = parseHourMinute(value.meetingTime);
    const meetingAt = value.hasMeeting && value.meetingDay && time ? toLocalIsoDateTime(value.meetingDay, time) : null;
    onSubmit({ title: value.title, body: value.body, needsAck: value.needsAck, meetingAt });
  });

  return (
    <Screen
      title={title}
      back
      backTo={backTo}
      footer={<Button label={submitLabel} loading={pending} onPress={() => void submit()} />}
    >
      <Section>
        <TextField
          control={control}
          name="title"
          label={t('notice.titleLabel')}
          placeholder={t('notice.titleExample')}
          maxLength={LIMITS.noticeTitleMax}
        />
        <TextField
          control={control}
          name="body"
          label={t('notice.bodyLabel')}
          optional
          multiline
          maxLength={LIMITS.noticeBodyMax}
        />
        <SwitchField control={control} name="hasMeeting" label={t('notice.hasMeeting')} />
        {hasMeeting ? (
          <>
            <DateField control={control} name="meetingDay" label={t('notice.meetingDay')} />
            <TextField
              control={control}
              name="meetingTime"
              label={t('notice.meetingTime')}
              placeholder={t('notice.timeExample')}
              inputMode="numeric"
            />
          </>
        ) : null}
        <SwitchField control={control} name="needsAck" label={t('notice.needsAck')} hint={t('notice.needsAckHint')} />
      </Section>
      {error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(error).key)}
        </Text>
      ) : null}
    </Screen>
  );
}
