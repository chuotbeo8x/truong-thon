import { router } from 'expo-router';
import { Link2, Send } from '@/components/ui/icons';
import { useTranslation } from 'react-i18next';
import { Share, View } from 'react-native';

import { Button, Icon, Text, useToast } from '@/components/ui';
import { publicPageUrl } from '@/lib/links';

/**
 * The link households open, shown on the blue band of the notices tab.
 * Sharing it to the group's Zalo chat is how the page reaches them.
 */
export function PublicLinkCard({ slug }: { slug: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const url = publicPageUrl(slug);
  const share = async () => {
    try {
      await Share.share({ message: url, url });
    } catch {
      toast(t('share.failed'));
    }
  };
  return (
    <View className="gap-3 rounded-xl bg-brand-foreground/10 p-3">
      <View className="flex-row items-start gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-lg bg-brand-foreground/15">
          <Icon as={Link2} tone="onBrand" size={20} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="font-semibold text-brand-foreground">{t('share.title')}</Text>
          <Text variant="muted" className="text-brand-foreground/80">
            {t('share.hint')}
          </Text>
          <Text selectable numberOfLines={1} className="font-medium text-sm text-brand-foreground underline">
            {url}
          </Text>
        </View>
      </View>
      <View className="flex-row gap-2">
        <Button
          className="flex-1"
          variant="inverse"
          size="sm"
          icon={Send}
          label={t('actions.shareZalo')}
          onPress={() => void share()}
        />
        <Button
          variant="onBand"
          size="sm"
          label={t('share.open')}
          onPress={() => router.push({ pathname: '/t/[slug]', params: { slug } })}
        />
      </View>
    </View>
  );
}
