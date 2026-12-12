import { cva, type VariantProps } from 'class-variance-authority';
import { View } from 'react-native';

import { cn } from '@/lib/cn';

import { Text } from './text';

const badgeVariants = cva('self-start rounded-full border px-2', {
  variants: {
    tone: {
      neutral: 'border-border bg-background',
      success: 'border-success',
      warning: 'border-warning',
      danger: 'border-danger',
      primary: 'border-primary',
    },
  },
  defaultVariants: { tone: 'neutral' },
});

const labelTone = { neutral: 'default', success: 'success', warning: 'warning', danger: 'danger', primary: 'primary' } as const;

export function Badge({ label, tone, className }: VariantProps<typeof badgeVariants> & { label: string; className?: string }) {
  return (
    <View className={cn(badgeVariants({ tone }), className)}>
      <Text variant="caption" tone={labelTone[tone ?? 'neutral']} className="font-medium">
        {label}
      </Text>
    </View>
  );
}
