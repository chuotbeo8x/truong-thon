import { router } from 'expo-router';
import { Settings } from '@/components/ui/icons';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { IconButton, Screen, type ScreenProps } from '@/components/ui';

import { useGroup } from './groups';
import { useGroupId } from './use-group-id';

/** Frame for the three tab screens: tab name as title, the group's name above it, settings on the right. */
export function GroupTabScreen({
  title,
  footer,
  scroll,
  children,
}: {
  title: string;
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
    inTabs: true,
    footer,
    scroll,
    right: (
      <IconButton
        icon={Settings}
        label={t('settings.title')}
        onPress={() => router.push({ pathname: '/g/[groupId]/settings', params: { groupId } })}
      />
    ),
    children,
  };
  return <Screen {...props} />;
}
