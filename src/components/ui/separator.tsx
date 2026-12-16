import { View } from 'react-native';

import { cn } from '@/lib/cn';

export function Separator({ className }: { className?: string }) {
  return <View aria-hidden className={cn('h-px w-full bg-border', className)} />;
}
