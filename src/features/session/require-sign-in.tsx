import { Redirect, usePathname } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';

import { ListSkeleton } from '@/components/ui';

import { rememberReturnTo } from './return-to';
import { useCurrentUser } from './session';

/** Screens for the group's own people: sends anyone not signed in back to the start screen. */
export function RequireSignIn({ children }: { children: ReactNode }) {
  const me = useCurrentUser();
  const pathname = usePathname();
  const unauthenticated = !me.isPending && !me.data;

  useEffect(() => {
    if (unauthenticated) rememberReturnTo(pathname);
  }, [unauthenticated, pathname]);

  if (me.isPending) {
    return (
      <View className="flex-1 bg-background p-4">
        <ListSkeleton rows={3} />
      </View>
    );
  }
  if (!me.data) {
    rememberReturnTo(pathname);
    return <Redirect href="/" />;
  }
  return <>{children}</>;
}
