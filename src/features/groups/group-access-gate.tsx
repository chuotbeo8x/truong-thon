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
 * Every group screen sits under this. A helper the leader took off sees why they can't get in
 * without mounting nested group queries underneath that would fire and fail.
 */
export function GroupAccessGate({ children }: { children: ReactNode }) {
  const errorText = useErrorText();
  const group = useGroup(useGroupId());
  const key = group.error ? toAppError(group.error).key : undefined;
  if (key === 'removedFromGroup') return <Removed message={errorText(key)} />;
  return <>{children}</>;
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
