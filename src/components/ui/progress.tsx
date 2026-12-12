import { View } from 'react-native';

import { cn } from '@/lib/cn';

/** A bar for "16 of 24 households"; turns green once everyone is in. The numbers are always written next to it too. */
export function Progress({ value, max, className }: { value: number; max: number; className?: string }) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <View
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cn('h-2.5 w-full overflow-hidden rounded-full bg-primary/15', className)}
    >
      <View
        className={cn('h-full rounded-full', percent === 100 ? 'bg-success' : 'bg-primary')}
        style={{ width: `${percent}%` }}
      />
    </View>
  );
}
