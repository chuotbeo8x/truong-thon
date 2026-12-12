import { cva, type VariantProps } from 'class-variance-authority';
import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { cn } from '@/lib/cn';

const textVariants = cva('font-normal text-base text-text', {
  variants: {
    variant: {
      body: '',
      title: 'text-xl font-bold',
      heading: 'text-lg font-semibold',
      subheading: 'text-base font-semibold',
      muted: 'text-sm text-text-muted',
      caption: 'text-xs text-text-muted',
      money: 'text-lg font-bold tabular-nums',
    },
    tone: {
      default: '',
      primary: 'text-primary',
      success: 'text-success',
      warning: 'text-warning',
      danger: 'text-danger',
    },
  },
  defaultVariants: { variant: 'body', tone: 'default' },
});

export type TextProps = RNTextProps & VariantProps<typeof textVariants> & { className?: string };

export function Text({ className, variant, tone, ...props }: TextProps) {
  const isHeading = variant === 'title' || variant === 'heading';
  return (
    <RNText
      role={isHeading ? 'heading' : undefined}
      className={cn(textVariants({ variant, tone }), className)}
      {...props}
    />
  );
}
