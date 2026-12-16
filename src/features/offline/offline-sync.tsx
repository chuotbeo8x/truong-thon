import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Text, useToast } from '@/components/ui';
import { CloudUpload, WifiOff } from '@/components/ui/icons';

import { outbox, sendItem, useOnline, useOutbox } from './offline';

const RETRY_MS = 15_000;

/**
 * Sends waiting changes as soon as the network is back, retries on transient errors, and allows tap-to-retry.
 * Mounted once, at the root of the app.
 */
export function OfflineSync() {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const online = useOnline();
  const pending = useOutbox();
  const busy = useRef(false);
  const [retryTick, setRetryTick] = useState(0);
  const [failedRun, setFailedRun] = useState<string | null>(null);
  const runKey = online && pending.length > 0 ? `${pending.length}:${retryTick}` : null;
  const retryWaiting = runKey !== null && failedRun === runKey;

  const retryNow = useCallback(() => {
    setFailedRun(null);
    setRetryTick((n) => n + 1);
  }, []);

  useEffect(() => {
    void outbox.load();
  }, []);

  useEffect(() => {
    if (!runKey || busy.current) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    busy.current = true;
    void outbox
      .flush(sendItem)
      .then(async ({ sent, refused, left }) => {
        if (sent > 0 || refused > 0) await client.invalidateQueries();
        if (refused > 0) toast(t('offline.someRefused', { count: refused }));
        else if (sent > 0) toast(t('offline.allSent'));
        if (!cancelled && left > 0) {
          setFailedRun(runKey);
          timer = setTimeout(() => {
            if (!cancelled) setRetryTick((n) => n + 1);
          }, RETRY_MS);
        } else if (!cancelled) {
          setFailedRun(null);
        }
      })
      .finally(() => {
        busy.current = false;
      });
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [runKey, client, toast, t]);

  if (online && pending.length === 0) return null;
  return <OfflineBar online={online} count={pending.length} retryWaiting={retryWaiting} onRetry={retryNow} />;
}

function OfflineBar({
  online,
  count,
  retryWaiting,
  onRetry,
}: {
  online: boolean;
  count: number;
  retryWaiting: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const label = !online
    ? count > 0
      ? t('offline.waiting', { count })
      : t('offline.noNetwork')
    : retryWaiting
      ? t('offline.waitingRetry', { count })
      : t('offline.sending', { count });
  return (
    <View pointerEvents="box-none" className="absolute inset-x-0 items-center px-4" style={{ top: insets.top + 4 }}>
      <Pressable
        disabled={!online || count === 0}
        accessibilityRole={online && count > 0 ? 'button' : undefined}
        accessibilityLabel={label}
        onPress={onRetry}
      >
        <View role="status" className="flex-row items-center gap-2 rounded-full bg-text px-4 py-2 shadow-card">
          <Icon as={online ? CloudUpload : WifiOff} size={16} className="text-background" />
          <Text variant="muted" className="font-medium text-background">
            {label}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}
