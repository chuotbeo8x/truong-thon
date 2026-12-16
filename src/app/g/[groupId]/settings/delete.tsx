import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, FormField, Input, QueryState, Screen, Text, useToast } from '@/components/ui';
import { useDeleteGroup, useGroup } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

/** The one step that can't be undone from the app, so it asks for the group's name. */
export default function DeleteGroupScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const group = useGroup(groupId);
  const remove = useDeleteGroup(groupId);
  const [typed, setTyped] = useState('');

  return (
    <Screen title={t('settings.delete')} back backTo={`/g/${groupId}/settings`}>
      <QueryState query={group}>
        {(g) => (
          <>
            <Text>{t('group.deleteHint')}</Text>
            <FormField label={t('settings.typeName', { name: g.name })}>
              <Input value={typed} onChangeText={setTyped} accessibilityLabel={t('settings.typeName', { name: g.name })} />
            </FormField>
            {remove.error ? (
              <Text tone="danger" role="alert">
                {errorText(toAppError(remove.error).key)}
              </Text>
            ) : null}
            <Button
              variant="destructive"
              label={t('settings.deleteForever')}
              disabled={typed.trim() !== g.name}
              loading={remove.isPending}
              onPress={() =>
                remove.mutate(typed, {
                  onSuccess: () => {
                    toast(t('settings.deleted'));
                    router.replace('/groups');
                  },
                })
              }
            />
          </>
        )}
      </QueryState>
    </Screen>
  );
}
