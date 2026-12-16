import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, HousePlate, ListSkeleton, Screen, Text } from '@/components/ui';
import { DEMO_SLUG, data } from '@/data';
import { clearReturnTo, peekReturnToSync, readReturnTo } from '@/features/session/return-to';
import { useCurrentUser, useSignIn } from '@/features/session/session';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

/** A few plates in a row, like the start of a street: the picture this app is about. */
const STREET = ['1', '3', '5', '7'];

export default function StartScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const me = useCurrentUser();
  const signIn = useSignIn();
  const [returnTo, setReturnTo] = useState<string | null | undefined>(() => peekReturnToSync() ?? undefined);
  const redirected = useRef(false);

  useEffect(() => {
    let active = true;
    void readReturnTo().then((path) => {
      if (active) setReturnTo(path);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!me.data || returnTo === undefined || redirected.current) return;
    redirected.current = true;
    const target = returnTo ?? '/groups';
    void clearReturnTo();
    router.replace(target as never);
  }, [me.data, returnTo]);

  return (
    <Screen
      brand
      hero={
        <View className="gap-6 py-8">
          <View className="flex-row gap-2" aria-hidden importantForAccessibility="no-hide-descendants">
            {STREET.map((houseNo) => (
              <HousePlate key={houseNo} houseNo={houseNo} size="lg" className="border border-brand-foreground/60" />
            ))}
          </View>
          <View className="gap-2">
            <Text className="font-semibold text-brand-foreground/80">{t('appName')}</Text>
            <Text className="font-bold text-2xl text-brand-foreground" role="heading">
              {t('start.tagline')}
            </Text>
          </View>
        </View>
      }
    >
      <Text className="text-text-muted">{t('start.lead')}</Text>
      {me.isPending || me.data ? (
        <ListSkeleton rows={1} />
      ) : (
        <>
          <Button
            size="lg"
            label={t('start.signInGoogle')}
            loading={signIn.isPending}
            onPress={() => signIn.mutate()}
          />
          {signIn.error ? (
            <Text tone="danger" role="alert">
              {errorText(toAppError(signIn.error).key)}
            </Text>
          ) : null}
        </>
      )}
      {data.kind === 'demo' ? (
        <Card>
          <Text>{t('demo.start')}</Text>
          <Button
            variant="secondary"
            label={t('demo.seePublicPage')}
            onPress={() => router.push({ pathname: '/t/[slug]', params: { slug: DEMO_SLUG } })}
          />
        </Card>
      ) : null}
    </Screen>
  );
}
