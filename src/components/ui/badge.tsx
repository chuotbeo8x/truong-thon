import { cva, type VariantProps } from 'class-variance-authority';
import { View } from 'react-native';

import { cn } from '@/lib/cn';

import { Text } from './text';

/** A short label on a soft tint of its colour; the words carry the meaning, the colour only helps. */
const badgeVariants = cva('self-start rounded-full px-2.5 py-0.5', {
  variants: {
    tone: {
      neutral: 'bg-border/70',
      success: 'bg-success/10',
      warning: 'bg-warning/10',
      danger: 'bg-danger/10',
      primary: 'bg-primary/10',
    },
  },
  defaultVariants: { tone: 'neutral' },
});

const labelTone = {
  neutral: 'default',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  primary: 'primary',
} as const;

export function Badge({
  label,
  tone,
  className,
}: VariantProps<typeof badgeVariants> & { label: string; className?: string }) {
  return (
    <View className={cn(badgeVariants({ tone }), className)}>
      <Text variant="caption" tone={labelTone[tone ?? 'neutral']} className="font-semibold">
        {label}
      </Text>
    </View>
  );
}
