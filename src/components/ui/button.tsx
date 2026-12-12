import { cva, type VariantProps } from 'class-variance-authority';
import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, View, type PressableProps } from 'react-native';

import { cn } from '@/lib/cn';

import { Icon } from './icon';
import { Text } from './text';

const buttonVariants = cva('flex-row items-center justify-center gap-2 rounded-lg', {
  variants: {
    variant: {
      primary: 'bg-primary shadow-card active:opacity-85',
      secondary: 'border border-border bg-surface active:opacity-80',
      ghost: 'active:bg-primary/10',
      destructive: 'bg-danger active:opacity-80',
      /** White button on the blue band. */
      inverse: 'bg-brand-foreground active:opacity-85',
      /** Outlined button on the blue band, next to an `inverse` one. */
      onBand: 'border border-brand-foreground/40 active:bg-brand-foreground/15',
    },
    size: {
      sm: 'min-h-11 px-3',
      md: 'min-h-11 px-4',
      lg: 'min-h-14 px-6',
    },
  },
  defaultVariants: { variant: 'primary', size: 'md' },
});

const labelVariants = cva('font-semibold', {
  variants: {
    variant: {
      primary: 'text-primary-foreground',
      secondary: 'text-text',
      ghost: 'text-primary',
      destructive: 'text-danger-foreground',
      inverse: 'text-brand',
      onBand: 'text-brand-foreground',
    },
    size: { sm: 'text-sm', md: 'text-base', lg: 'text-base' },
  },
  defaultVariants: { variant: 'primary', size: 'md' },
});

const iconTone = {
  primary: 'onPrimary',
  secondary: 'text',
  ghost: 'primary',
  destructive: 'onPrimary',
  inverse: 'brand',
  onBand: 'onBrand',
} as const;

export type ButtonProps = Omit<PressableProps, 'children'> &
  VariantProps<typeof buttonVariants> & {
    label: string;
    icon?: LucideIcon;
    loading?: boolean;
    className?: string;
  };

/** One primary button per screen at most (ui-standard). */
export function Button({ label, icon, loading, disabled, variant, size, className, ...props }: ButtonProps) {
  const inactive = disabled || loading;
  const tone = iconTone[variant ?? 'primary'];
  return (
    <Pressable
      role="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      className={cn(buttonVariants({ variant, size }), inactive && 'opacity-50', className)}
      {...props}
    >
      {loading ? (
        <View className="h-5 w-5 items-center justify-center">
          <ActivityIndicator size="small" className={labelVariants({ variant })} />
        </View>
      ) : icon ? (
        <Icon as={icon} tone={tone} size={20} />
      ) : null}
      <Text className={labelVariants({ variant, size })} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

export type IconButtonProps = Omit<PressableProps, 'children'> & {
  icon: LucideIcon;
  label: string;
  /** `onBrand` for buttons on the blue band at the top of a main screen. */
  tone?: 'text' | 'onBrand';
  className?: string;
};

/** Icon-only button; label is read out by screen readers. */
export function IconButton({ icon, label, tone = 'text', className, ...props }: IconButtonProps) {
  return (
    <Pressable
      role="button"
      accessibilityLabel={label}
      hitSlop={4}
      className={cn(
        'h-11 w-11 items-center justify-center rounded-full',
        tone === 'onBrand' ? 'active:bg-brand-foreground/15' : 'active:bg-primary/10',
        className,
      )}
      {...props}
    >
      <Icon as={icon} tone={tone} size={24} />
    </Pressable>
  );
}
