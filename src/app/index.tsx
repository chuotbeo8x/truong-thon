import { Redirect, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, HousePlate, ListSkeleton, Screen, Text } from '@/components/ui';
import { DEMO_SLUG, data } from '@/data';
import { useCurrentUser, useSignIn } from '@/features/session/session';

/** A few plates in a row, like the start of a street: the picture this app is about. */
const STREET = ['1', '3', '5', '7'];

export default function StartScreen() {
  const { t } = useTranslation();
  const me = useCurrentUser();
  const signIn = useSignIn();

  if (me.data) return <Redirect href="/groups" />;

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
      {me.isPending ? (
        <ListSkeleton rows={1} />
      ) : (
        <Button
          size="lg"
          label={t('start.signInGoogle')}
          loading={signIn.isPending}
          onPress={() => signIn.mutate(undefined, { onSuccess: () => router.replace('/groups') })}
        />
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
