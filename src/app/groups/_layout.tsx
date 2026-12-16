import { Stack } from 'expo-router';

import { RequireSignIn } from '@/features/session/require-sign-in';

export default function GroupsLayout() {
  return (
    <RequireSignIn>
      <Stack screenOptions={{ headerShown: false }} />
    </RequireSignIn>
  );
}
