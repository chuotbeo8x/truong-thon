import { router } from 'expo-router';
import { CircleCheck } from '@/components/ui/icons';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, FormField, Icon, Input, Section, Text } from '@/components/ui';
import { isLastFourInput } from '@/core';
import type { VoteResult } from '@/data';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';
import { formatTime } from '@/lib/format';

import { HousePicker } from './house-picker';
import { useRememberedHouse } from './public';

export type HouseCheckInput = { householdId: string; lastFour: string; consent: boolean };

/**
 * The one way a household confirms it is that house: pick the number, type the last 4 digits of its phone,
 * agree to the consent text the first time. Used for "đã đọc" on notices and for answering a poll.
 */
export function HouseCheck({
  slug,
  title,
  hint,
  buttonLabel,
  send,
  pending,
  error,
  done,
  before,
  blocked,
  onEdit,
}: {
  slug: string;
  title: string;
  hint: string;
  buttonLabel: string;
  send: (input: HouseCheckInput) => Promise<VoteResult>;
  pending: boolean;
  error: unknown;
  /** Shown once the house is confirmed. */
  done: (houseNo: string, again: () => void) => ReactNode;
  /** Shown above the house picker, such as the poll's choices. */
  before?: ReactNode;
  /** A reason the button cannot be pressed yet, shown after a press. */
  blocked?: string;
  onEdit?: () => void;
}) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const remembered = useRememberedHouse(slug);
  const [picked, setPicked] = useState<string | null>(null);
  const [lastFour, setLastFour] = useState('');
  const [result, setResult] = useState<VoteResult | null>(null);
  const [touched, setTouched] = useState(false);
  const householdId = picked ?? remembered.householdId;
  const digitsOk = isLastFourInput(lastFour);

  const changed = () => {
    setResult(null);
    onEdit?.();
  };

  const submit = (consent: boolean) => {
    setTouched(true);
    if (blocked || !householdId || !digitsOk) return;
    send({ householdId, lastFour, consent })
      .then((r) => {
        setResult(r);
        if (r.status === 'ok') remembered.remember(householdId);
      })
      .catch(() => {});
  };

  if (result?.status === 'ok') {
    return (
      <Card>
        <View className="flex-row items-center gap-3">
          <Icon as={CircleCheck} size={24} tone="success" />
          <View className="flex-1">
            {done(result.houseNo, () => {
              setResult(null);
              setLastFour('');
              setTouched(false);
            })}
          </View>
        </View>
      </Card>
    );
  }

  if (result?.status === 'needsConsent') {
    return (
      <Section title={t('public.consentTitle')}>
        <Text>{t('public.consent')}</Text>
        <Button
          variant="ghost"
          label={t('privacy.link')}
          onPress={() => router.push({ pathname: '/t/[slug]/du-lieu', params: { slug } })}
        />
        <Button label={t('public.consentAgree')} loading={pending} onPress={() => submit(true)} />
      </Section>
    );
  }

  const problem =
    result?.status === 'wrong'
      ? t('ack.wrong', { ns: 'errors' })
      : result?.status === 'noPhone'
        ? t('ack.noPhone', { ns: 'errors' })
        : result?.status === 'locked'
          ? t('ack.locked', { ns: 'errors', time: formatTime(result.until) })
          : result?.status === 'closed'
            ? t('vote.closed', { ns: 'errors' })
            : error
              ? errorText(toAppError(error).key)
              : undefined;

  return (
    <Section title={title}>
      <Text variant="muted">{hint}</Text>
      {before}
      {touched && blocked ? (
        <Text tone="danger" role="alert">
          {blocked}
        </Text>
      ) : null}
      <HousePicker
        slug={slug}
        value={householdId}
        onChange={(h) => {
          setPicked(h.id);
          changed();
        }}
      />
      {touched && !householdId ? (
        <Text tone="danger" role="alert">
          {t('public.pickHouseFirst')}
        </Text>
      ) : null}
      <FormField
        label={t('public.lastFour')}
        hint={t('public.lastFourHint')}
        error={touched && !digitsOk ? t('public.lastFourError') : undefined}
      >
        <Input
          value={lastFour}
          onChangeText={(v) => {
            setLastFour(v.replace(/\D/g, '').slice(0, 4));
            changed();
          }}
          keyboardType="number-pad"
          maxLength={4}
          accessibilityLabel={t('public.lastFour')}
        />
      </FormField>
      {problem ? (
        <Text tone="danger" role="alert">
          {problem}
        </Text>
      ) : null}
      <Button label={buttonLabel} loading={pending} onPress={() => submit(false)} />
    </Section>
  );
}
