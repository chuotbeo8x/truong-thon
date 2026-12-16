import '../global.css';
import '@/lib/i18n';

import { BeVietnamPro_400Regular } from '@expo-google-fonts/be-vietnam-pro/400Regular';
import { BeVietnamPro_500Medium } from '@expo-google-fonts/be-vietnam-pro/500Medium';
import { BeVietnamPro_600SemiBold } from '@expo-google-fonts/be-vietnam-pro/600SemiBold';
import { BeVietnamPro_700Bold } from '@expo-google-fonts/be-vietnam-pro/700Bold';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { router, Stack, type ErrorBoundaryProps, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button, Card, Text, ToastProvider, useToast } from '@/components/ui';
import { OfflineSync } from '@/features/offline/offline-sync';
import { useAuthSync } from '@/features/session/session';
import { useAppLanguage } from '@/hooks/use-app-language';
import { getFirebase } from '@/lib/firebase';
import { subscribeForegroundPush } from '@/lib/push';

function AuthSync() {
  useAuthSync();
  return null;
}

function PushForegroundToast() {
  const toast = useToast();
  const { t } = useTranslation();

  useEffect(() => {
    const client = getFirebase();
    if (!client) return;
    return subscribeForegroundPush(client, (payload) => {
      const message =
        payload.title && payload.body
          ? `${payload.title}: ${payload.body}`
          : payload.title || payload.body || t('push.foregroundTitle');
      const url = payload.url;
      toast(
        message,
        url && url.startsWith('/')
          ? { action: { label: t('share.open'), onPress: () => router.push(url as Href) } }
          : undefined,
      );
    });
  }, [t, toast]);

  return null;
}

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();
  return (
    <SafeAreaProvider>
      <View className="flex-1 items-center justify-center bg-background p-6">
        <Card className="w-full max-w-screen-sm gap-4">
          <Text variant="heading">{t('errorBoundary.title')}</Text>
          <Text variant="muted">{t('errorBoundary.body')}</Text>
          <Button label={t('actions.retry')} onPress={() => void retry()} />
        </Card>
      </View>
    </SafeAreaProvider>
  );
}

export default function RootLayout() {
  useAppLanguage();
  // Be Vietnam Pro draws Vietnamese marks cleanly; load only the 4 weights used.
  const [fontsLoaded, fontError] = useFonts({
    BeVietnamPro_400Regular,
    BeVietnamPro_500Medium,
    BeVietnamPro_600SemiBold,
    BeVietnamPro_700Bold,
  });
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // Without network a list still shows what was read last, and a change can wait on the phone.
          queries: { staleTime: 30_000, retry: 1, networkMode: 'offlineFirst' },
          mutations: { networkMode: 'always' },
        },
      }),
  );
  if (Platform.OS !== 'web' && !fontsLoaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthSync />
        <ToastProvider>
          <Stack screenOptions={{ headerShown: false }} />
          <OfflineSync />
          <PushForegroundToast />
        </ToastProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
