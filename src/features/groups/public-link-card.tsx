import { router } from 'expo-router';
import { Link2, RefreshCw } from '@/components/ui/icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, Icon, Sheet, Text } from '@/components/ui';
import { ShareButton } from '@/features/share/share-button';
import { publicPageUrl } from '@/lib/links';

/**
 * The link households open, shown on the blue band of the notices tab or as a card in settings.
 * Sharing it to the group's Zalo chat is how the page reaches them.
 */
export function PublicLinkCard({
  slug,
  surface = 'band',
  onRotate,
  rotating,
}: {
  slug: string;
  surface?: 'band' | 'card';
  onRotate?: () => void;
  rotating?: boolean;
}) {
  const { t } = useTranslation();
  const [confirmRotate, setConfirmRotate] = useState(false);
  const url = publicPageUrl(slug);
  const isCard = surface === 'card';

  const body = (
    <>
      <View className="flex-row items-start gap-3">
        <View
          className={
            isCard
              ? 'h-10 w-10 items-center justify-center rounded-lg bg-primary/10'
              : 'h-10 w-10 items-center justify-center rounded-lg bg-brand-foreground/15'
          }
        >
          <Icon as={Link2} tone={isCard ? 'primary' : 'onBrand'} size={20} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text className={isCard ? 'font-semibold text-text' : 'font-semibold text-brand-foreground'}>
            {t('share.title')}
          </Text>
          <Text variant="muted" className={isCard ? undefined : 'text-brand-foreground/80'}>
            {t('share.hint')}
          </Text>
          <Text
            selectable
            numberOfLines={1}
            className={
              isCard ? 'font-medium text-sm text-primary underline' : 'font-medium text-sm text-brand-foreground underline'
            }
          >
            {url}
          </Text>
        </View>
      </View>
      <View className="flex-row flex-wrap gap-2">
        <ShareButton className="flex-1" variant={isCard ? 'secondary' : 'inverse'} size="sm" url={url} />
        <Button
          variant={isCard ? 'secondary' : 'onBand'}
          size="sm"
          label={t('share.open')}
          onPress={() => router.push({ pathname: '/t/[slug]', params: { slug } })}
        />
        {onRotate ? (
          <Button
            variant={isCard ? 'ghost' : 'onBand'}
            size="sm"
            icon={RefreshCw}
            label={t('share.rotate')}
            loading={rotating}
            onPress={() => setConfirmRotate(true)}
          />
        ) : null}
      </View>
      <Sheet open={confirmRotate} onClose={() => setConfirmRotate(false)} title={t('share.rotateTitle')}>
        <Text variant="muted">{t('share.rotateBody')}</Text>
        <View className="flex-row gap-2">
          <Button
            className="flex-1"
            variant="secondary"
            label={t('actions.cancel')}
            onPress={() => setConfirmRotate(false)}
          />
          <Button
            className="flex-1"
            variant="destructive"
            label={t('share.rotateConfirm')}
            loading={rotating}
            onPress={() => {
              setConfirmRotate(false);
              onRotate?.();
            }}
          />
        </View>
      </Sheet>
    </>
  );

  if (isCard) return <Card>{body}</Card>;
  return <View className="gap-3 rounded-xl bg-brand-foreground/10 p-3">{body}</View>;
}
