import { Info } from '@/components/ui/icons';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { IS_DEMO } from '@/data';

/** A plain line so nobody mistakes the sample group for a real one. */
export function DemoBanner() {
  const { t } = useTranslation();
  if (!IS_DEMO) return null;
  return (
    <View className="flex-row items-center gap-2 rounded-md border border-warning px-3 py-2">
      <Icon as={Info} size={20} tone="warning" />
      <Text variant="muted" className="flex-1">
        {t('demo.banner')}
      </Text>
    </View>
  );
}
