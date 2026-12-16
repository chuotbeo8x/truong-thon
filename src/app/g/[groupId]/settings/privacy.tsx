import { useTranslation } from 'react-i18next';

import { QueryState, Screen, Section, Text } from '@/components/ui';
import { can } from '@/core';
import type { Group } from '@/data';
import { useGroup } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { NoticeConfirm } from '@/features/privacy/notice-confirm';
import { PrivacyNotice } from '@/features/privacy/privacy-notice';
import { ShareButton } from '@/features/share/share-button';
import { formatDate } from '@/lib/format';
import { privacyPageUrl } from '@/lib/links';

/** The page the leader sends to households, and whether the leader has confirmed they were told. */
export default function GroupPrivacyScreen() {
  const { t } = useTranslation();
  const groupId = useGroupId();
  const group = useGroup(groupId);
  return (
    <Screen title={t('privacy.title')} back backTo={`/g/${groupId}/settings`}>
      <QueryState query={group}>{(g) => <PrivacyBody group={g} />}</QueryState>
    </Screen>
  );
}

function PrivacyBody({ group }: { group: Group }) {
  const { t } = useTranslation();
  const notice = group.householdNotice;
  return (
    <>
      <Section>
        {notice ? (
          <Text>{t('householdNotice.done', { date: formatDate(notice.at), name: notice.byName })}</Text>
        ) : (
          <Text variant="muted">{t('householdNotice.notYet')}</Text>
        )}
        <ShareButton url={privacyPageUrl(group.slug)} text={t('privacy.shareText', { group: group.name })} label={t('privacy.share')} />
        {!notice && can(group.role, 'group.edit') ? (
          <NoticeConfirm groupId={group.id} label={t('householdNotice.confirmButton')} />
        ) : null}
      </Section>
      <PrivacyNotice groupName={group.name} />
    </>
  );
}
