import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { HousePlate, Text } from '@/components/ui';

/**
 * House plates to tap, for leaders: pick one house (a hiếu hỉ entry) or several (houses on a turn, houses left out).
 * The leader's list already knows every house, so there is no search here.
 */
export function HouseGrid({
  houses,
  selected,
  onToggle,
  label,
}: {
  houses: readonly { id: string; houseNo: string }[];
  selected: readonly string[];
  onToggle: (id: string) => void;
  label: string;
}) {
  const { t } = useTranslation();
  if (houses.length === 0) return <Text variant="muted">{t('household.emptyList')}</Text>;
  return (
    <View accessibilityLabel={label} className="flex-row flex-wrap gap-2">
      {houses.map((h) => {
        const on = selected.includes(h.id);
        return (
          <Pressable
            key={h.id}
            role="checkbox"
            aria-checked={on}
            accessibilityLabel={t('household.houseNo', { houseNo: h.houseNo })}
            onPress={() => onToggle(h.id)}
            className={on ? 'rounded-md active:opacity-70' : 'rounded-md opacity-45 active:opacity-70'}
          >
            <HousePlate houseNo={h.houseNo} size="lg" selected={on} />
          </Pressable>
        );
      })}
    </View>
  );
}
