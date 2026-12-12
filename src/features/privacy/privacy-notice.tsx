import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Section, Text } from '@/components/ui';

const KEEPS = ['house', 'name', 'phone', 'activity', 'family'] as const;

/**
 * What the group keeps about each household, who sees it, what for, for how long and how to have it removed.
 * The same words show on the public page and in the group's settings.
 */
export function PrivacyNotice({ groupName }: { groupName: string }) {
  const { t } = useTranslation();
  return (
    <>
      <Text>{t('privacy.intro', { group: groupName })}</Text>
      <Section title={t('privacy.keepTitle')}>
        <View role="list" className="gap-2">
          {KEEPS.map((k) => (
            <Text key={k} role="listitem">
              {`• ${t(`privacy.keep.${k}`)}`}
            </Text>
          ))}
        </View>
        <Text variant="muted">{t('privacy.notKeep')}</Text>
      </Section>
      <Section title={t('privacy.whoTitle')}>
        <Text>{t('privacy.who')}</Text>
      </Section>
      <Section title={t('privacy.whyTitle')}>
        <Text>{t('privacy.why')}</Text>
      </Section>
      <Section title={t('privacy.howLongTitle')}>
        <Text>{t('privacy.howLong')}</Text>
      </Section>
      <Section title={t('privacy.removeTitle')}>
        <Text>{t('privacy.remove')}</Text>
      </Section>
    </>
  );
}
