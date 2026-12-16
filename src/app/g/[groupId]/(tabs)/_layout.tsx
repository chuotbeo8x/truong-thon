import { Tabs } from 'expo-router';
import { Bell, ClipboardList, House, Wallet } from '@/components/ui/icons';
import type { LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, type ColorValue } from 'react-native';

import { useThemeColors } from '@/lib/theme';

/** Bottom tabs on phones; a sidebar from 768px wide (ui-standard §3). */
export default function GroupTabsLayout() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const wide = useWindowDimensions().width >= 768;
  const icon = (Glyph: LucideIcon) =>
    function TabIcon({ color }: { color: ColorValue }) {
      return <Glyph color={String(color)} size={24} />;
    };
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: wide ? 'left' : 'bottom',
        tabBarLabelPosition: wide ? 'beside-icon' : 'below-icon',
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.background, borderColor: colors.border },
        tabBarLabelStyle: { fontSize: 12, fontFamily: 'BeVietnamPro_600SemiBold' },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="notices" options={{ title: t('tabs.notices'), tabBarIcon: icon(Bell) }} />
      <Tabs.Screen name="fund" options={{ title: t('tabs.fund'), tabBarIcon: icon(Wallet) }} />
      <Tabs.Screen name="community" options={{ title: t('tabs.community'), tabBarIcon: icon(ClipboardList) }} />
      <Tabs.Screen name="households" options={{ title: t('tabs.households'), tabBarIcon: icon(House) }} />
    </Tabs>
  );
}
