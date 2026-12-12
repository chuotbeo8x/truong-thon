import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { cn } from '@/lib/cn';

import { Text } from './text';

/**
 * A house number drawn like the blue plate on Vietnamese houses: white number, thin white inner line.
 * It is how a house is recognised everywhere in the app, by leaders and households alike.
 */
export function HousePlate({
  houseNo,
  size = 'md',
  selected,
  className,
}: {
  houseNo: string;
  size?: 'sm' | 'md' | 'lg';
  /** In a picker: the chosen plate gets a ring so it stands out without relying on colour. */
  selected?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <View
      accessible
      accessibilityLabel={t('household.houseNo', { houseNo })}
      className={cn(
        'items-center justify-center rounded-md bg-primary p-0.5',
        size === 'sm' && 'min-h-8 min-w-10',
        size === 'md' && 'min-h-11 min-w-12',
        size === 'lg' && 'min-h-14 min-w-16',
        selected && 'border-2 border-text',
        className,
      )}
    >
      <View className="flex-1 items-center justify-center self-stretch rounded-md border border-primary-foreground/70 px-1.5">
        <Text
          numberOfLines={1}
          className={cn(
            'font-bold tabular-nums text-primary-foreground',
            size === 'sm' && 'text-sm',
            size === 'md' && 'text-base',
            size === 'lg' && 'text-lg',
          )}
        >
          {houseNo}
        </Text>
      </View>
    </View>
  );
}
