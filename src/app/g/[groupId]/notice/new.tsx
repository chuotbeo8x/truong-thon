import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useToast } from '@/components/ui';
import { useGroupId } from '@/features/groups/use-group-id';
import { NoticeForm } from '@/features/notices/notice-form';
import { useCreateNotice } from '@/features/notices/notices';

export default function NewNoticeScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const groupId = useGroupId();
  const create = useCreateNotice(groupId);

  return (
    <NoticeForm
      title={t('notice.write')}
      submitLabel={t('notice.post')}
      pending={create.isPending}
      error={create.error}
      backTo={`/g/${groupId}/notices`}
      onSubmit={(input) =>
        create.mutate(input, {
          onSuccess: (noticeId) => {
            toast(t('notice.posted'));
            router.replace({ pathname: '/g/[groupId]/notice/[noticeId]', params: { groupId, noticeId } });
          },
        })
      }
    />
  );
}
