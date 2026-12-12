import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { DateField, SwitchField, TextField } from '@/components/form';
import { Button, Screen, Section, Text, useToast } from '@/components/ui';
import { LIMITS, noticeSchema } from '@/core';
import { useGroupId } from '@/features/groups/use-group-id';
import { useCreateNotice } from '@/features/notices/notices';
import { useErrorText } from '@/hooks/use-error-text';
import { parseHourMinute, toLocalIsoDateTime } from '@/lib/dates';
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

export default function NewNoticeScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const create = useCreateNotice(groupId);
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(formSchema),
    mode: 'onBlur',
    defaultValues: { title: '', body: '', needsAck: true, hasMeeting: false, meetingDay: null, meetingTime: '' },
  });
  const hasMeeting = useWatch({ control, name: 'hasMeeting' });

  const submit = handleSubmit((value) => {
    const time = parseHourMinute(value.meetingTime);
    const meetingAt = value.hasMeeting && value.meetingDay && time ? toLocalIsoDateTime(value.meetingDay, time) : null;
    create.mutate(
      { title: value.title, body: value.body, needsAck: value.needsAck, meetingAt },
      {
        onSuccess: (noticeId) => {
          toast(t('notice.posted'));
          router.replace({ pathname: '/g/[groupId]/notice/[noticeId]', params: { groupId, noticeId } });
        },
      },
    );
  });

  return (
    <Screen
      title={t('notice.write')}
      back
      backTo={`/g/${groupId}/notices`}
      footer={<Button label={t('notice.post')} loading={create.isPending} onPress={() => void submit()} />}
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
      {create.error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(create.error).key)}
        </Text>
      ) : null}
    </Screen>
  );
}
