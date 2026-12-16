import { Pressable, View, type PressableProps, type ViewProps } from 'react-native';

import { cn } from '@/lib/cn';

/** The look of everything that sits on the page: white, rounded, a faint edge and a soft shadow. */
export const SURFACE = 'rounded-xl border border-border/70 bg-surface shadow-card';

export function Card({ className, ...props }: ViewProps & { className?: string }) {
  return <View className={cn(SURFACE, 'gap-3 p-4', className)} {...props} />;
}

export function PressableCard({ className, ...props }: PressableProps & { className?: string }) {
  return <Pressable role="button" className={cn(SURFACE, 'gap-3 p-4 active:bg-primary/5', className)} {...props} />;
}

/** Rows of `ListItem` with lines between them, grouped on one card. */
export function ListGroup({ className, ...props }: ViewProps & { className?: string }) {
  return <View className={cn(SURFACE, 'overflow-hidden', className)} {...props} />;
}
