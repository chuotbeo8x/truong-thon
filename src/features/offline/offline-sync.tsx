import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Text, useToast } from '@/components/ui';
import { CloudUpload, WifiOff } from '@/components/ui/icons';

import { outbox, sendItem, useOnline, useOutbox } from './offline';

/**
 * Sends waiting changes as soon as the network is back, then tells the person.
 * Mounted once, at the root of the app.
 */
export function OfflineSync() {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const online = useOnline();
  const pending = useOutbox();
  const busy = useRef(false);

  useEffect(() => {
    void outbox.load();
  }, []);

  useEffect(() => {
    if (!online || pending.length === 0 || busy.current) return;
    busy.current = true;
    void outbox
      .flush(sendItem)
      .then(async ({ sent, refused }) => {
        await client.invalidateQueries();
        if (refused > 0) toast(t('offline.someRefused', { count: refused }));
        else if (sent > 0) toast(t('offline.allSent'));
      })
      .finally(() => {
        busy.current = false;
      });
  }, [online, pending.length, client, toast, t]);

  if (online && pending.length === 0) return null;
  return <OfflineBar online={online} count={pending.length} />;
}

function OfflineBar({ online, count }: { online: boolean; count: number }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const label = online
    ? t('offline.sending', { count })
    : count > 0
      ? t('offline.waiting', { count })
      : t('offline.noNetwork');
  return (
    <View pointerEvents="none" className="absolute inset-x-0 items-center" style={{ top: insets.top + 4 }}>
      <View role="status" className="flex-row items-center gap-2 rounded-full bg-text px-4 py-2 shadow-card">
        <Icon as={online ? CloudUpload : WifiOff} size={16} className="text-background" />
        <Text variant="muted" className="font-medium text-background">
          {label}
        </Text>
      </View>
    </View>
  );
}
