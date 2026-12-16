import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, Icon, Text, useToast } from '@/components/ui';
import { Bell, BellOff } from '@/components/ui/icons';

import { usePushSubscription } from './public';

/** Residents opt into push alerts from this group with no login or app store download. */
export function PublicPushCard({ slug, groupName }: { slug: string; groupName: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const push = usePushSubscription({ scope: 'public', slug });

  if (push.support === 'unsupported') return null;

  const onToggle = async () => {
    if (push.enabled) {
      await push.disable();
      toast(t('push.disabled'));
      return;
    }
    const result = await push.enable();
    if (result === 'enabled') toast(t('push.enabled'));
    else if (result === 'denied') toast(t('push.deniedHint'));
    else toast(t('push.enableFailed'));
  };

  return (
    <Card>
      <View className="flex-row items-start gap-3">
        <Icon as={push.enabled ? Bell : BellOff} tone={push.enabled ? 'primary' : 'muted'} size={22} />
        <View className="flex-1 gap-1">
          <Text variant="subheading">{t('push.publicTitle', { name: groupName })}</Text>
          <Text variant="muted">
            {push.support === 'ios-needs-pwa'
              ? t('push.iosHint')
              : push.support === 'denied'
                ? t('push.deniedHint')
                : push.enabled
                  ? t('push.enabled')
                  : t('push.publicHint')}
          </Text>
        </View>
      </View>
      {push.support === 'supported' ? (
        <Button
          variant={push.enabled ? 'secondary' : 'primary'}
          icon={push.enabled ? BellOff : Bell}
          label={push.loading ? t('push.enabling') : push.enabled ? t('push.disable') : t('push.enable')}
          loading={push.loading}
          onPress={() => void onToggle()}
        />
      ) : null}
    </Card>
  );
}
