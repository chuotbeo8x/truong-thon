import { router } from 'expo-router';
import { Settings } from '@/components/ui/icons';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { IconButton, Screen, type ScreenProps } from '@/components/ui';

import { useGroup } from './groups';
import { useGroupId } from './use-group-id';

/**
 * Frame for the three tab screens: the blue band with the group's name, the tab's name and settings,
 * and `hero` for the one thing that tab is about (the link to share, the balance, the number of houses).
 */
export function GroupTabScreen({
  title,
  hero,
  footer,
  scroll,
  children,
}: {
  title: string;
  hero?: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const groupId = useGroupId();
  const group = useGroup(groupId);
  const props: ScreenProps = {
    title,
    eyebrow: group.data?.name,
    brand: true,
    hero,
    inTabs: true,
    footer,
    scroll,
    right: (
      <IconButton
        icon={Settings}
        tone="onBrand"
        label={t('settings.title')}
        onPress={() => router.push({ pathname: '/g/[groupId]/settings', params: { groupId } })}
      />
    ),
    children,
  };
  return <Screen {...props} />;
}
