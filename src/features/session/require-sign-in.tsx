import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { ListSkeleton } from '@/components/ui';

import { useCurrentUser } from './session';

/** Screens for the group's own people: sends anyone not signed in back to the start screen. */
export function RequireSignIn({ children }: { children: ReactNode }) {
  const me = useCurrentUser();
  if (me.isPending) {
    return (
      <View className="flex-1 bg-background p-4">
        <ListSkeleton rows={3} />
      </View>
    );
  }
  if (!me.data) return <Redirect href="/" />;
  return <>{children}</>;
}
