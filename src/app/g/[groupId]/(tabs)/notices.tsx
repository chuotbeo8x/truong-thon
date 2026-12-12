import { router } from 'expo-router';
import { Megaphone } from '@/components/ui/icons';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, EmptyState, QueryState, Section } from '@/components/ui';
import { can } from '@/core';
import { GroupTabScreen } from '@/features/groups/group-screen';
import { useGroup } from '@/features/groups/groups';
import { PublicLinkCard } from '@/features/groups/public-link-card';
import { useGroupId } from '@/features/groups/use-group-id';
import { NoticeCard } from '@/features/notices/notice-card';
import { useNotices } from '@/features/notices/notices';

export default function NoticesTab() {
  const { t } = useTranslation();
  const groupId = useGroupId();
  const group = useGroup(groupId);
  const notices = useNotices(groupId);
  const mayWrite = can(group.data?.role ?? null, 'notice.create');
  const write = () => router.push({ pathname: '/g/[groupId]/notice/new', params: { groupId } });

  return (
    <GroupTabScreen
      title={t('tabs.notices')}
      hero={group.data ? <PublicLinkCard slug={group.data.slug} /> : null}
      footer={mayWrite && notices.data?.length ? <Button label={t('notice.write')} onPress={write} /> : null}
    >
      <Section title={notices.data?.length ? t('notice.listTitle') : undefined}>
        <QueryState query={notices}>
          {(list) =>
            list.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                kind="notice"
                message={t('notice.empty')}
                actions={mayWrite ? [{ label: t('notice.write'), onPress: write }] : []}
              />
            ) : (
              <View className="gap-3">
                {list.map((notice) => (
                  <NoticeCard
                    key={notice.id}
                    notice={notice}
                    showAcks
                    onPress={() =>
                      router.push({
                        pathname: '/g/[groupId]/notice/[noticeId]',
                        params: { groupId, noticeId: notice.id },
                      })
                    }
                  />
                ))}
              </View>
            )
          }
        </QueryState>
      </Section>
    </GroupTabScreen>
  );
}
