import { Stack } from 'expo-router';

import { GroupAccessGate } from '@/features/groups/group-access-gate';
import { RequireSignIn } from '@/features/session/require-sign-in';

export default function GroupLayout() {
  return (
    <RequireSignIn>
      <GroupAccessGate>
        <Stack screenOptions={{ headerShown: false }} />
      </GroupAccessGate>
    </RequireSignIn>
  );
}
