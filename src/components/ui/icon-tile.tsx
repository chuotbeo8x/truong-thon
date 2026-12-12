import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { cn } from '@/lib/cn';

import { Icon } from './icon';

/** What a tile stands for. Each kind has its own colour so lists can be told apart at a glance. */
export type TileKind = 'default' | 'notice' | 'income' | 'expense' | 'group' | 'poll' | 'duty' | 'family' | 'danger';

// Written out in full so Tailwind finds every class.
const KIND_CLASSES: Record<TileKind, { tile: string; icon: string }> = {
  default: { tile: 'bg-primary/10', icon: 'text-primary' },
  notice: { tile: 'bg-kind-notice/15', icon: 'text-kind-notice' },
  income: { tile: 'bg-kind-income/15', icon: 'text-kind-income' },
  expense: { tile: 'bg-kind-expense/15', icon: 'text-kind-expense' },
  group: { tile: 'bg-kind-group/15', icon: 'text-kind-group' },
  poll: { tile: 'bg-kind-poll/15', icon: 'text-kind-poll' },
  duty: { tile: 'bg-kind-duty/15', icon: 'text-kind-duty' },
  family: { tile: 'bg-kind-family/15', icon: 'text-kind-family' },
  danger: { tile: 'bg-danger/10', icon: 'text-danger' },
};

const SIZES = {
  md: { box: 'h-10 w-10 rounded-lg', icon: 20 },
  lg: { box: 'h-16 w-16 rounded-full', icon: 28 },
} as const;

/** An icon on a soft square of its kind's colour, at the start of a card or row. Decorative. */
export function IconTile({
  icon,
  kind = 'default',
  size = 'md',
  className,
}: {
  icon: LucideIcon;
  kind?: TileKind;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const colors = KIND_CLASSES[kind];
  return (
    <View aria-hidden className={cn('items-center justify-center', SIZES[size].box, colors.tile, className)}>
      <Icon as={icon} size={SIZES[size].icon} className={colors.icon} />
    </View>
  );
}
