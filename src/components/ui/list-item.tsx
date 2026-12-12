import { ChevronRight } from '@/components/ui/icons';
import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';

import { Icon } from './icon';
import { Text } from './text';

export type ListItemProps = {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  right?: ReactNode;
  onPress?: () => void;
  className?: string;
};

export function ListItem({ title, subtitle, icon, right, onPress, className }: ListItemProps) {
  const content = (
    <>
      {icon ? <Icon as={icon} tone="muted" size={20} /> : null}
      <View className="flex-1 gap-1">
        <Text className="font-medium">{title}</Text>
        {subtitle ? <Text variant="muted">{subtitle}</Text> : null}
      </View>
      {right}
      {onPress ? <Icon as={ChevronRight} tone="muted" size={20} /> : null}
    </>
  );
  const base = cn('min-h-12 flex-row items-center gap-3 px-4 py-3', className);
  if (!onPress) return <View className={base}>{content}</View>;
  return (
    <Pressable role="button" onPress={onPress} className={cn(base, 'active:bg-surface')}>
      {content}
    </Pressable>
  );
}
