import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { QueryState, Screen } from '@/components/ui';
import { PrivacyNotice } from '@/features/privacy/privacy-notice';
import { usePublicPage } from '@/features/public/public';

/** Public: what the group keeps about each household. Linked from the group's page and the consent box. */
export default function PublicPrivacyScreen() {
  const { t } = useTranslation();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const page = usePublicPage(slug);
  return (
    <Screen title={t('privacy.title')} back backTo={`/t/${slug}`}>
      <QueryState query={page}>{(p) => <PrivacyNotice groupName={p.group.name} />}</QueryState>
    </Screen>
  );
}
