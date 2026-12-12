import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmptyState, Screen, Text } from '@/components/ui';
import { UserX } from '@/components/ui/icons';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

import { useGroup } from './groups';
import { useGroupId } from './use-group-id';

/**
 * Every group screen sits under this. A helper the leader took off sees why they can't get in,
 * instead of "group not found" on each screen. Anything else is left to the screens.
 * The screens stay mounted underneath, so the router keeps the address it was given.
 */
export function GroupAccessGate({ children }: { children: ReactNode }) {
  const errorText = useErrorText();
  const group = useGroup(useGroupId());
  const key = group.error ? toAppError(group.error).key : undefined;
  const removed = key === 'removedFromGroup';
  return (
    <View className="flex-1">
      <View className="flex-1" aria-hidden={removed} importantForAccessibility={removed ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {removed ? (
        <View className="absolute inset-0 bg-background">
          <Removed message={errorText(key)} />
        </View>
      ) : null}
    </View>
  );
}

function Removed({ message }: { message?: string }) {
  const { t } = useTranslation();
  return (
    <Screen>
      <View className="flex-1 justify-center gap-2" role="alert">
        <Text variant="title" className="text-center">
          {message}
        </Text>
        <EmptyState
          icon={UserX}
          kind="danger"
          message={t('groups.removedHint')}
          actions={[{ label: t('groups.backToMine'), onPress: () => router.replace('/groups') }]}
        />
      </View>
    </Screen>
  );
}
