import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Share, View } from 'react-native';

import { Button, Card, Text, useToast } from '@/components/ui';
import { publicPageUrl } from '@/lib/links';

/** The link households open. Sharing it to the group's Zalo chat is how the page reaches them. */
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
    <Card>
      <Text variant="subheading">{t('share.title')}</Text>
      <Text variant="muted">{t('share.hint')}</Text>
      <Text selectable className="text-primary" numberOfLines={2}>
        {url}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        <Button variant="secondary" size="sm" label={t('actions.shareZalo')} onPress={() => void share()} />
        <Button
          variant="ghost"
          size="sm"
          label={t('share.open')}
          onPress={() => router.push({ pathname: '/t/[slug]', params: { slug } })}
        />
      </View>
    </Card>
  );
}
