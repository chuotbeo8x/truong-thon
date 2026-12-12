import { ChevronRight } from '@/components/ui/icons';
import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';

import { HousePlate } from './house-plate';
import { Icon } from './icon';
import { IconTile, type TileKind } from './icon-tile';
import { Text } from './text';

export type ListItemProps = {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  /** Colour of the icon's tile, by what the row is (a notice, money in, money out...). */
  kind?: TileKind;
  /** House number shown as a plate before the title, for rows that stand for one house. */
  house?: string;
  right?: ReactNode;
  onPress?: () => void;
  className?: string;
};

export function ListItem({ title, subtitle, icon, kind, house, right, onPress, className }: ListItemProps) {
  const content = (
    <>
      {house ? <HousePlate houseNo={house} /> : icon ? <IconTile icon={icon} kind={kind} /> : null}
      <View className="flex-1 gap-1">
        <Text className="font-medium">{title}</Text>
        {subtitle ? (
          <Text variant="muted" numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
      {onPress ? <Icon as={ChevronRight} tone="muted" size={20} /> : null}
    </>
  );
  const base = cn('min-h-14 flex-row items-center gap-3 px-4 py-3', className);
  if (!onPress) return <View className={base}>{content}</View>;
  return (
    <Pressable role="button" onPress={onPress} className={cn(base, 'active:bg-primary/10')}>
      {content}
    </Pressable>
  );
}
