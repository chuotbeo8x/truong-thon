import type { LucideIcon, LucideProps } from 'lucide-react-native';
import { cssInterop } from 'nativewind';

import { cn } from '@/lib/cn';

const tones = {
  text: 'text-text',
  muted: 'text-text-muted',
  primary: 'text-primary',
  onPrimary: 'text-primary-foreground',
  onBrand: 'text-brand-foreground',
  brand: 'text-brand',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
} as const;

export type IconTone = keyof typeof tones;

type IconProps = LucideProps & { as: LucideIcon; tone?: IconTone; className?: string };

function IconImpl({ as: Component, ...props }: IconProps) {
  return <Component {...props} />;
}

// Lets a text-color class set the icon's color, so icons use the same tokens as text.
cssInterop(IconImpl, {
  className: { target: 'style', nativeStyleToProp: { color: true } },
});

/** Decorative unless given accessibilityLabel; icon-only buttons put the label on the button. */
export function Icon({ tone = 'text', size = 20, className, ...props }: IconProps) {
  return <IconImpl size={size} strokeWidth={2} className={cn(tones[tone], className)} aria-hidden {...props} />;
}
