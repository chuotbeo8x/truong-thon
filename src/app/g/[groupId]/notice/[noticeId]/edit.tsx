import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { QueryState, Screen, useToast } from '@/components/ui';
import { useGroupId } from '@/features/groups/use-group-id';
import { NoticeForm } from '@/features/notices/notice-form';
import { useNotice, useUpdateNotice } from '@/features/notices/notices';

export default function EditNoticeScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const groupId = useGroupId();
  const { noticeId } = useLocalSearchParams<{ noticeId: string }>();
  const notice = useNotice(groupId, noticeId);
  const update = useUpdateNotice(groupId, noticeId);

  if (!notice.data) {
    return (
      <Screen title={t('notice.edit')} back backTo={`/g/${groupId}/notice/${noticeId}`}>
        <QueryState query={notice}>{() => null}</QueryState>
      </Screen>
    );
  }

  return (
    <NoticeForm
      title={t('notice.edit')}
      initial={notice.data.notice}
      submitLabel={t('actions.save')}
      pending={update.isPending}
      error={update.error}
      backTo={`/g/${groupId}/notice/${noticeId}`}
      onSubmit={(input) =>
        update.mutate(input, {
          onSuccess: () => {
            toast(t('notice.saved'));
            if (router.canGoBack()) router.back();
            else router.replace({ pathname: '/g/[groupId]/notice/[noticeId]', params: { groupId, noticeId } });
          },
        })
      }
    />
  );
}
