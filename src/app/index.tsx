import { router } from 'expo-router';
import { Fragment, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Button,
  Card,
  HousePlate,
  Input,
  ListGroup,
  ListItem,
  ListSkeleton,
  Screen,
  Section,
  Separator,
  Sheet,
  Text,
} from '@/components/ui';
import { Link2 } from '@/components/ui/icons';
import { extractPublicSlug } from '@/core';
import { DEMO_SLUG, data } from '@/data';
import { useRecentGroups } from '@/features/public/public';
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
  const recentGroups = useRecentGroups();
  const [returnTo, setReturnTo] = useState<string | null | undefined>(() => peekReturnToSync() ?? undefined);
  const [leaderOpen, setLeaderOpen] = useState(() => !!peekReturnToSync());
  const [linkText, setLinkText] = useState('');
  const [linkError, setLinkError] = useState(false);
  const redirected = useRef(false);

  useEffect(() => {
    let active = true;
    void readReturnTo().then((path) => {
      if (!active) return;
      setReturnTo(path);
      if (path) setLeaderOpen(true);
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

  const openByLink = () => {
    const slug = extractPublicSlug(linkText);
    if (!slug) {
      setLinkError(true);
      return;
    }
    setLinkError(false);
    router.push({ pathname: '/t/[slug]', params: { slug } });
  };

  if (me.data) {
    return (
      <Screen brand title={t('appName')}>
        <ListSkeleton rows={2} />
      </Screen>
    );
  }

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

      {recentGroups.data && recentGroups.data.length > 0 ? (
        <Section title={t('start.recentTitle')}>
          <ListGroup>
            {recentGroups.data.map((group, index) => (
              <Fragment key={group.slug}>
                {index > 0 ? <Separator /> : null}
                <ListItem
                  icon={Link2}
                  kind="group"
                  title={group.name}
                  subtitle={group.area || undefined}
                  onPress={() => router.push({ pathname: '/t/[slug]', params: { slug: group.slug } })}
                />
              </Fragment>
            ))}
          </ListGroup>
        </Section>
      ) : null}

      <Card>
        <Text variant="subheading">{t('start.openGroupTitle')}</Text>
        <Text variant="muted">{t('start.openGroupHint')}</Text>
        <Input
          value={linkText}
          onChangeText={(value) => {
            setLinkText(value);
            if (linkError) setLinkError(false);
          }}
          placeholder={t('start.openGroupPlaceholder')}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          invalid={linkError}
          accessibilityLabel={t('start.openGroupTitle')}
          onSubmitEditing={openByLink}
        />
        {linkError ? (
          <Text tone="danger" role="alert">
            {t('start.invalidGroupLink')}
          </Text>
        ) : null}
        <Button size="lg" label={t('start.openGroupButton')} onPress={openByLink} />
      </Card>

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

      <View className="items-center pt-2">
        <Button variant="ghost" size="sm" label={t('start.leaderEntry')} onPress={() => setLeaderOpen(true)} />
      </View>

      <Sheet open={leaderOpen} onClose={() => setLeaderOpen(false)} title={t('start.leaderSheetTitle')}>
        <Text variant="muted">{t('start.leaderSheetHint')}</Text>
        {me.isPending ? (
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
      </Sheet>
    </Screen>
  );
}
