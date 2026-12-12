import { Redirect, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, ListSkeleton, Screen, Text } from '@/components/ui';
import { DEMO_SLUG, data } from '@/data';
import { useCurrentUser, useSignIn } from '@/features/session/session';

export default function StartScreen() {
  const { t } = useTranslation();
  const me = useCurrentUser();
  const signIn = useSignIn();

  if (me.data) return <Redirect href="/groups" />;

  return (
    <Screen className="min-h-full justify-center gap-8 py-12">
      <View className="gap-2">
        <Text variant="caption" tone="primary" className="font-semibold">
          {t('appName')}
        </Text>
        <Text className="text-2xl font-bold" role="heading">
          {t('start.tagline')}
        </Text>
        <Text className="text-text-muted">{t('start.lead')}</Text>
      </View>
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
