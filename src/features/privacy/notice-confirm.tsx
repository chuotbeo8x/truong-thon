import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Checkbox, Text, useToast } from '@/components/ui';
import { useConfirmHouseholdNotice } from '@/features/groups/groups';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

/** The leader ticks that the households were told, then confirms. Who and when are kept. */
export function NoticeConfirm({ groupId, label, onDone }: { groupId: string; label: string; onDone?: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const confirm = useConfirmHouseholdNotice(groupId);
  const [told, setTold] = useState(false);
  return (
    <>
      <Checkbox checked={told} onChange={setTold} label={t('householdNotice.confirm')} />
      {confirm.error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(confirm.error).key)}
        </Text>
      ) : null}
      <Button
        label={label}
        disabled={!told}
        loading={confirm.isPending}
        onPress={() =>
          confirm.mutate(undefined, {
            onSuccess: () => {
              toast(t('householdNotice.confirmed'));
              onDone?.();
            },
          })
        }
      />
    </>
  );
}
