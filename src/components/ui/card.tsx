import { Pressable, View, type PressableProps, type ViewProps } from 'react-native';

import { cn } from '@/lib/cn';

export function Card({ className, ...props }: ViewProps & { className?: string }) {
  return <View className={cn('gap-3 rounded-lg border border-border bg-surface p-4', className)} {...props} />;
}

export function PressableCard({ className, ...props }: PressableProps & { className?: string }) {
  return (
    <Pressable
      role="button"
      className={cn('gap-3 rounded-lg border border-border bg-surface p-4 active:opacity-80', className)}
      {...props}
    />
  );
}
