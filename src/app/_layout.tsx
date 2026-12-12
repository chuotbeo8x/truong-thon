import '../global.css';
import '@/lib/i18n';

import {
  BeVietnamPro_400Regular,
  BeVietnamPro_500Medium,
  BeVietnamPro_600SemiBold,
  BeVietnamPro_700Bold,
  useFonts,
} from '@expo-google-fonts/be-vietnam-pro';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider } from '@/components/ui';
import { OfflineSync } from '@/features/offline/offline-sync';
import { useAppLanguage } from '@/hooks/use-app-language';

export default function RootLayout() {
  useAppLanguage();
  // Be Vietnam Pro draws Vietnamese marks cleanly. If it can't load, the device's own font is used.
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
  if (!fontsLoaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <Stack screenOptions={{ headerShown: false }} />
          <OfflineSync />
        </ToastProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
